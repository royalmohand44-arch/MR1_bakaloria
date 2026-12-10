/**
 * أكواد التفعيل — منطق نقي + عمليات الخادم (استرداد/تفعيل).
 * الدفع يدوي: الطالب يحوّل المبلغ ثم يحصل على كود من الإدارة.
 * لا يُفعَّل أي بحث إلا بكود صالح أصدرته الإدارة — لا وهم إطلاقًا.
 */
import { randomInt } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ApiError } from "./http.js";

export const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** توليد كود غير قابل للتخمين: MR1-XXXXXXXXXX */
export function generateCode(): string {
  let body = "";
  for (let i = 0; i < 10; i++) body += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return `MR1-${body}`;
}

export function normalizeCode(raw: unknown): string {
  return String(raw ?? "").trim().toUpperCase().replace(/\s+/g, "");
}

export function isValidCodeFormat(code: string): boolean {
  return /^MR1-[A-HJ-KM-NP-Z2-9]{10}$/.test(code);
}

export interface CreditRow {
  id: string;
  subject_id: string | null;
  consumed_at: string | null;
}

/** اختيار الرصيد: مادة مطابقة أولًا، ثم رصيد أي مادة */
export function pickCredit(credits: CreditRow[], subjectId: string): CreditRow | null {
  const free = credits.filter((c) => !c.consumed_at);
  return free.find((c) => c.subject_id === subjectId) ?? free.find((c) => c.subject_id === null) ?? null;
}

interface ProjectLite {
  id: string;
  user_id: string;
  subject_id: string;
  status: string;
  answers_complete: boolean;
}

/** تفعيل مشروع برصيد: استهلاك الرصيد + تسجيل دفعة بالكود + تحويل الحالة إلى paid */
export async function activateWithCredit(
  admin: SupabaseClient,
  userId: string,
  project: ProjectLite,
  credit: CreditRow,
): Promise<boolean> {
  const nowIso = new Date().toISOString();

  const { data: consumed } = await admin
    .from("code_credits")
    .update({ consumed_at: nowIso, project_id: project.id })
    .eq("id", credit.id)
    .is("consumed_at", null)
    .select("id");
  if (!consumed?.length) return false;

  const { data: subject } = await admin
    .from("subjects")
    .select("price, currency")
    .eq("id", project.subject_id)
    .single();
  const amount = Number(subject?.price ?? 0) > 0 ? Number(subject!.price) : 0.01;

  const { error: payErr } = await admin.from("payments").insert({
    user_id: userId,
    project_id: project.id,
    provider: "activation_code",
    provider_reference: `CREDIT:${credit.id}`,
    idempotency_key: `code-activate:${project.id}`,
    amount,
    currency: subject?.currency || "EGP",
    status: "paid",
    metadata: { method: "activation_code", credit_id: credit.id },
  });
  if (payErr) {
    // تراجع عن استهلاك الرصيد عند فشل تسجيل الدفعة
    await admin.from("code_credits").update({ consumed_at: null, project_id: null }).eq("id", credit.id);
    if (String(payErr.message || "").includes("duplicate") || String(payErr.code || "") === "23505") {
      return false; // الدفع مسجّل بالفعل (تفعيل سابق)
    }
    throw new ApiError(500, "DB_ERROR", "تعذر تسجيل الدفعة بالكود.");
  }

  const { data: upd } = await admin
    .from("research_projects")
    .update({ status: "paid", updated_at: nowIso })
    .eq("id", project.id)
    .in("status", ["draft", "awaiting_payment"])
    .select("id");
  return Boolean(upd?.length);
}

function assertProjectActivatable(project: ProjectLite): void {
  if (["paid", "generating", "generated"].includes(project.status)) {
    throw new ApiError(409, "ALREADY_ACTIVE", "هذا البحث مُفعَّل بالفعل.");
  }
  if (!project.answers_complete) {
    throw new ApiError(422, "ANSWERS_INCOMPLETE", "أكمل الاستبيان أولًا قبل التفعيل.");
  }
}

export interface RedeemResult {
  kind: "project" | "package";
  granted: number;
  activated: boolean;
}

/** استرداد كود: يمنح الأرصدة، ويُفعِّل المشروع مباشرة إن تم تمريره */
export async function performRedeem(
  admin: SupabaseClient,
  userId: string,
  rawCode: unknown,
  projectId?: string,
): Promise<RedeemResult> {
  const code = normalizeCode(rawCode);
  if (!isValidCodeFormat(code)) throw new ApiError(422, "CODE_INVALID", "صيغة الكود غير صحيحة.");

  const { data: row } = await admin
    .from("activation_codes")
    .select("id, code, kind, subject_id, is_active, redeemed_by")
    .eq("code", code)
    .maybeSingle();
  if (!row) throw new ApiError(404, "CODE_NOT_FOUND", "الكود غير صحيح.");
  if (!row.is_active) throw new ApiError(409, "CODE_DISABLED", "الكود معطّل.");
  if (row.redeemed_by) throw new ApiError(409, "CODE_ALREADY_USED", "الكود مستخدم بالفعل.");

  let project: ProjectLite | null = null;
  if (projectId) {
    const { data: p } = await admin
      .from("research_projects")
      .select("id, user_id, subject_id, status, answers_complete")
      .eq("id", projectId)
      .maybeSingle();
    if (!p || p.user_id !== userId) throw new ApiError(404, "NOT_FOUND", "المشروع غير موجود.");
    assertProjectActivatable(p);
    project = p;
  }

  // تحديد الأرصدة الممنوحة
  const creditsToGrant: Array<{ subject_id: string | null }> = [];
  if (row.kind === "package") {
    const { data: subjects } = await admin.from("subjects").select("id").eq("is_active", true).order("slug");
    for (const s of subjects ?? []) creditsToGrant.push({ subject_id: s.id });
    if (!creditsToGrant.length) throw new ApiError(500, "DB_ERROR", "تعذر قراءة المواد.");
  } else {
    creditsToGrant.push({ subject_id: row.subject_id });
  }

  // حجز الكود (منع السباق بين طلبين متزامنين)
  const { data: claimed } = await admin
    .from("activation_codes")
    .update({ redeemed_by: userId, redeemed_at: new Date().toISOString() })
    .eq("id", row.id)
    .is("redeemed_by", null)
    .select("id");
  if (!claimed?.length) throw new ApiError(409, "CODE_ALREADY_USED", "الكود مستخدم بالفعل.");

  const { data: inserted, error } = await admin
    .from("code_credits")
    .insert(creditsToGrant.map((c) => ({ user_id: userId, code_id: row.id, subject_id: c.subject_id })))
    .select("id, subject_id, consumed_at");
  if (error || !inserted?.length) throw new ApiError(500, "DB_ERROR", "تعذر تفعيل الكود.");

  let activated = false;
  if (project) {
    const credit = pickCredit(inserted as CreditRow[], project.subject_id);
    if (credit) activated = await activateWithCredit(admin, userId, project, credit);
  }

  return { kind: row.kind as "project" | "package", granted: inserted.length, activated };
}

/** تفعيل مشروع برصيد موجود لدى الطالب */
export async function performActivation(
  admin: SupabaseClient,
  userId: string,
  projectId: string,
): Promise<{ activated: true }> {
  const { data: p } = await admin
    .from("research_projects")
    .select("id, user_id, subject_id, status, answers_complete")
    .eq("id", projectId)
    .maybeSingle();
  if (!p || p.user_id !== userId) throw new ApiError(404, "NOT_FOUND", "المشروع غير موجود.");
  assertProjectActivatable(p);

  const { data: credits } = await admin
    .from("code_credits")
    .select("id, subject_id, consumed_at")
    .eq("user_id", userId)
    .is("consumed_at", null);
  const credit = pickCredit((credits ?? []) as CreditRow[], p.subject_id);
  if (!credit) {
    throw new ApiError(402, "NO_CREDITS", "لا يوجد رصيد تفعيل صالح لهذه المادة — أدخل كود التفعيل أو تواصل عبر واتساب.");
  }
  const done = await activateWithCredit(admin, userId, p, credit);
  if (!done) throw new ApiError(409, "ALREADY_ACTIVE", "تعذر التفعيل — ربما تم التفعيل سابقًا.");
  return { activated: true };
}
