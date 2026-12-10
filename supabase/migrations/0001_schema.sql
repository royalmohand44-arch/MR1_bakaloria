-- ============================================================
-- MR1 Research Studio — Schema (Migration 0001)
-- Supabase PostgreSQL — جداول + قيود + فهارس + RLS
-- ============================================================

create type user_role as enum ('student', 'admin');
create type project_status as enum ('draft', 'awaiting_payment', 'paid', 'generating', 'generated', 'failed');
create type payment_status as enum ('pending', 'paid', 'failed', 'refunded');

-- ---------- الملفات الشخصية ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  email text not null default '',
  role user_role not null default 'student',
  is_suspended boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_role_idx on public.profiles (role);

-- إنشاء ملف شخصي تلقائيًا عند التسجيل
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''), coalesce(new.email, ''));
  return new;
end; $$;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- المواد ----------
create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug in ('arabic', 'english', 'history', 'programming')),
  name text not null,
  name_en text not null default '',
  description text not null default '',
  price numeric(10,2) not null default 0 check (price >= 0),
  currency text not null default 'EGP',
  is_active boolean not null default true,
  language text not null default 'ar' check (language in ('ar', 'en')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- الاستبيانات (أسئلة ثابتة) ----------
create table public.questionnaires (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects (id) on delete cascade,
  title text not null,
  version int not null default 1,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (subject_id, version)
);

create table public.questionnaire_questions (
  id uuid primary key default gen_random_uuid(),
  questionnaire_id uuid not null references public.questionnaires (id) on delete cascade,
  code text not null,
  question_text text not null,
  help_text text,
  field_type text not null check (field_type in ('text', 'textarea', 'select', 'radio', 'checkbox')),
  options jsonb,
  is_required boolean not null default true,
  display_order int not null default 0,
  unique (questionnaire_id, code)
);
create index questionnaire_questions_order_idx
  on public.questionnaire_questions (questionnaire_id, display_order);

-- ---------- الأبحاث ----------
create table public.research_projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  subject_id uuid not null references public.subjects (id),
  questionnaire_id uuid references public.questionnaires (id),
  title text not null default '',
  status project_status not null default 'draft',
  answers jsonb not null default '{}'::jsonb,
  answers_complete boolean not null default false,
  generated_content jsonb,
  generation_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index research_projects_user_idx on public.research_projects (user_id);
create index research_projects_status_idx on public.research_projects (status);

create table public.research_revisions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.research_projects (id) on delete cascade,
  content jsonb not null,
  label text,
  created_at timestamptz not null default now()
);
create index research_revisions_project_idx on public.research_revisions (project_id, created_at desc);

-- ---------- المدفوعات ----------
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id),
  project_id uuid not null references public.research_projects (id) on delete cascade,
  provider text not null,
  provider_reference text unique,
  idempotency_key text unique not null,
  amount numeric(10,2) not null check (amount > 0),
  currency text not null default 'EGP',
  status payment_status not null default 'pending',
  failure_reason text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- دفعة ناجحة واحدة فقط لكل بحث (منع الخصم/التأكيد مرتين)
create unique index payments_one_paid_per_project
  on public.payments (project_id) where status = 'paid';
create index payments_user_idx on public.payments (user_id);

-- ---------- استهلاك الذكاء الاصطناعي ----------
create table public.ai_usage_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete set null,
  project_id uuid references public.research_projects (id) on delete set null,
  model text not null,
  input_tokens int,
  output_tokens int,
  estimated_cost numeric(10,4),
  status text not null default 'success' check (status in ('success', 'error')),
  error text,
  created_at timestamptz not null default now()
);
create index ai_usage_logs_created_idx on public.ai_usage_logs (created_at desc);

-- ---------- إعدادات النظام ----------
create table public.system_settings (
  id uuid primary key default gen_random_uuid(),
  setting_key text not null unique,
  setting_value jsonb not null,
  updated_at timestamptz not null default now()
);

-- ---------- سجل الأحداث الإدارية ----------
create table public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid references public.profiles (id) on delete set null,
  action text not null,
  details jsonb,
  created_at timestamptz not null default now()
);

-- ============================================================
-- Row Level Security
-- ============================================================
alter table public.profiles enable row level security;
alter table public.subjects enable row level security;
alter table public.questionnaires enable row level security;
alter table public.questionnaire_questions enable row level security;
alter table public.research_projects enable row level security;
alter table public.research_revisions enable row level security;
alter table public.payments enable row level security;
alter table public.ai_usage_logs enable row level security;
alter table public.system_settings enable row level security;
alter table public.admin_audit_logs enable row level security;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- profiles
create policy "profiles_select_own_or_admin" on public.profiles
  for select using (auth.uid() = id or public.is_admin());
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);
create policy "profiles_update_admin" on public.profiles
  for update using (public.is_admin()) with check (public.is_admin());

-- منع الطالب من تعديل دوره أو تعليق حسابه
create or replace function public.protect_profile_columns()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if new.role is distinct from old.role or new.is_suspended is distinct from old.is_suspended then
      raise exception 'changing role/suspension is not allowed';
    end if;
    if new.id is distinct from old.id then
      raise exception 'changing id is not allowed';
    end if;
  end if;
  new.updated_at = now();
  return new;
end; $$;
create trigger protect_profile_columns_trg
  before update on public.profiles
  for each row execute function public.protect_profile_columns();

-- subjects: قراءة للجميع المسجّلين، تعديل للإدارة فقط
create policy "subjects_select" on public.subjects
  for select using (is_active or public.is_admin());
create policy "subjects_admin_all" on public.subjects
  for all using (public.is_admin()) with check (public.is_admin());

-- questionnaires: قراءة فقط للطلاب (النشطة)، إدارة للإدارة
create policy "questionnaires_select" on public.questionnaires
  for select using (is_active or public.is_admin());
create policy "questionnaires_admin_all" on public.questionnaires
  for all using (public.is_admin()) with check (public.is_admin());
create policy "questions_select" on public.questionnaire_questions
  for select using (
    exists (select 1 from public.questionnaires q
            where q.id = questionnaire_id and (q.is_active or public.is_admin()))
  );
create policy "questions_admin_all" on public.questionnaire_questions
  for all using (public.is_admin()) with check (public.is_admin());

-- research_projects: الطالب يرى/يعدّل مشاريعه فقط
create policy "projects_select_own_or_admin" on public.research_projects
  for select using (auth.uid() = user_id or public.is_admin());
create policy "projects_insert_own" on public.research_projects
  for insert with check (auth.uid() = user_id);
create policy "projects_update_own" on public.research_projects
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "projects_delete_own" on public.research_projects
  for delete using (auth.uid() = user_id and status in ('draft', 'awaiting_payment'));

-- تغيير حالة الدفع/الإنشاء للخادم فقط (service role = auth.uid() null)
create or replace function public.protect_project_status()
returns trigger language plpgsql security definer set search_path = public as $$
declare allowed constant text[] := array['draft', 'awaiting_payment'];
begin
  if auth.uid() is not null and not public.is_admin() then
    if new.user_id is distinct from old.user_id or new.subject_id is distinct from old.subject_id then
      raise exception 'changing owner/subject is not allowed';
    end if;
    if (not (old.status = any(allowed))) or (not (new.status = any(allowed))) then
      if new.status is distinct from old.status then
        raise exception 'status change is server-only';
      end if;
    end if;
    if new.answers_complete is distinct from old.answers_complete and new.answers_complete then
      null; -- مسموح للطالب: إكمال الاستبيان يفعّل answers_complete عبر الخادم فقط أيضًا
    end if;
  end if;
  new.updated_at = now();
  return new;
end; $$;
create trigger protect_project_status_trg
  before update on public.research_projects
  for each row execute function public.protect_project_status();

-- research_revisions: مالك المشروع فقط
create policy "revisions_select_own_or_admin" on public.research_revisions
  for select using (
    exists (select 1 from public.research_projects p
            where p.id = project_id and (p.user_id = auth.uid() or public.is_admin()))
  );
create policy "revisions_insert_own" on public.research_revisions
  for insert with check (
    exists (select 1 from public.research_projects p
            where p.id = project_id and p.user_id = auth.uid())
  );
create policy "revisions_delete_own" on public.research_revisions
  for delete using (
    exists (select 1 from public.research_projects p
            where p.id = project_id and p.user_id = auth.uid())
  );

-- payments: الطالب يرى مدفوعاته فقط ولا يستطيع الإنشاء أو التعديل إطلاقًا
create policy "payments_select_own_or_admin" on public.payments
  for select using (auth.uid() = user_id or public.is_admin());

-- ai_usage_logs: للإدارة فقط
create policy "ai_usage_select_admin" on public.ai_usage_logs
  for select using (public.is_admin());

-- system_settings: قراءة للإدارة
create policy "settings_select_admin" on public.system_settings
  for select using (public.is_admin());
create policy "settings_write_admin" on public.system_settings
  for all using (public.is_admin()) with check (public.is_admin());

-- admin_audit_logs: قراءة وكتابة للإدارة
create policy "audit_select_admin" on public.admin_audit_logs
  for select using (public.is_admin());
create policy "audit_insert_admin" on public.admin_audit_logs
  for insert with check (public.is_admin() and admin_id = auth.uid());

-- updated_at عام
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;
create trigger touch_subjects before update on public.subjects
  for each row execute function public.touch_updated_at();
create trigger touch_payments before update on public.payments
  for each row execute function public.touch_updated_at();
create trigger touch_settings before update on public.system_settings
  for each row execute function public.touch_updated_at();
