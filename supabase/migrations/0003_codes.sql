-- ============================================================
-- نظام أكواد التفعيل (دفع يدوي: تحويل + كود تفعيل)
-- كود مشروع واحد (للمادة) أو كود باكدج (المواد الأربعة)
-- ============================================================

create table public.activation_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  kind text not null check (kind in ('project', 'package')),
  subject_id uuid references public.subjects (id) on delete set null,
  is_active boolean not null default true,
  redeemed_by uuid references auth.users (id) on delete set null,
  redeemed_at timestamptz,
  note text not null default '',
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index activation_codes_code_idx on public.activation_codes (code);
create index activation_codes_redeemed_idx on public.activation_codes (redeemed_by);

-- رصيد التفعيل الناتج عن الأكواد: باكدج = 4 أرصدة (مادة لكل مادة)، مشروع = رصيد واحد
create table public.code_credits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  code_id uuid not null references public.activation_codes (id) on delete cascade,
  subject_id uuid references public.subjects (id) on delete cascade,
  project_id uuid references public.research_projects (id) on delete set null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);
create index code_credits_user_idx on public.code_credits (user_id);
create index code_credits_code_idx on public.code_credits (code_id);

alter table public.activation_codes enable row level security;
alter table public.code_credits enable row level security;

-- الأكواد: إدارة فقط (التحقق من الاستخدام يتم على الخادم)
create policy "codes_select_admin" on public.activation_codes
  for select using (public.is_admin());
create policy "codes_write_admin" on public.activation_codes
  for all using (public.is_admin()) with check (public.is_admin());

-- الأرصدة: الطالب يرى رصيده فقط
create policy "credits_select_own_or_admin" on public.code_credits
  for select using (auth.uid() = user_id or public.is_admin());

create trigger touch_codes before update on public.activation_codes
  for each row execute function public.touch_updated_at();

-- الأسعار الجديدة + معلومات الدفع والتواصل (قابلة للتعديل من لوحة الإدارة)
update public.subjects set price = 50, updated_at = now();

insert into public.system_settings (setting_key, setting_value) values
  ('package_price_cents', '14900'::jsonb),
  ('transfer_number', '"01013409819"'::jsonb),
  ('whatsapp_number', '"201228387319"'::jsonb)
on conflict (setting_key) do update set setting_value = excluded.setting_value, updated_at = now();
