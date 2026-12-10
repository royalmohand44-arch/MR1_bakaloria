import type { VercelRequest, VercelResponse } from "@vercel/node";
import { handler, ok, fail, methodGuard, rateLimit, getClientIp, ApiError } from "../_lib/http.js";
import { supabaseAdmin, requireUser, requireProfile } from "../_lib/supabaseAdmin.js";

/**
 * الاستبيانات ثابتة: يعيد نفس الأسئلة بالترتيب نفسه لكل الطلاب
 * (تُقرأ من قاعدة البيانات — لا تُولَّد بالذكاء الاصطناعي إطلاقًا).
 */
export default handler(async (req: VercelRequest, res: VercelResponse) => {
  if (!methodGuard(req, res, ["GET"])) return;
  const rl = rateLimit(`q:${getClientIp(req)}`, 60, 60_000);
  if (!rl.allowed) return fail(res, 429, "RATE_LIMITED", "طلبات كثيرة جدًا.");

  await requireUser(req.headers.authorization);
  const slug = String(req.query.slug || "");
  if (!["arabic", "english", "history", "programming"].includes(slug)) {
    throw new ApiError(404, "SUBJECT_NOT_FOUND", "المادة غير موجودة.");
  }

  const { data: subject, error: sErr } = await supabaseAdmin()
    .from("subjects")
    .select("id, slug, name, price, currency, is_active, language")
    .eq("slug", slug)
    .single();
  if (sErr || !subject) throw new ApiError(404, "SUBJECT_NOT_FOUND", "المادة غير موجودة.");
  if (!subject.is_active) throw new ApiError(409, "SUBJECT_INACTIVE", "هذه المادة متوقفة حاليًا.");

  // أحدث إصدار نشط من الاستبيان
  const { data: qn, error: qErr } = await supabaseAdmin()
    .from("questionnaires")
    .select("id, title, version, is_active")
    .eq("subject_id", subject.id)
    .eq("is_active", true)
    .order("version", { ascending: false })
    .limit(1)
    .single();
  if (qErr || !qn) throw new ApiError(404, "QUESTIONNAIRE_NOT_FOUND", "لا يوجد استبيان معتمد لهذه المادة.");

  const { data: questions, error: qqErr } = await supabaseAdmin()
    .from("questionnaire_questions")
    .select("id, questionnaire_id, code, question_text, help_text, field_type, options, is_required, display_order")
    .eq("questionnaire_id", qn.id)
    .order("display_order");
  if (qqErr) throw new ApiError(500, "DB_ERROR", "تعذر قراءة أسئلة الاستبيان.");

  ok(res, { subject, questionnaire: { ...qn, questions: questions ?? [] } });
});
