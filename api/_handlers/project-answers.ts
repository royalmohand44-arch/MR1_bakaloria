import type { VercelRequest, VercelResponse } from "@vercel/node";
import { handler, ok, fail, methodGuard, ApiError } from "../_lib/http.js";
import { supabaseAdmin, requireUser, requireProfile } from "../_lib/supabaseAdmin.js";
import { getOwnedProject, hasPaidPayment } from "../_lib/project.js";
import { answersSchema, validateAnswers } from "../../shared/validation.js";

/**
 * حفظ إجابات الاستبيان (Autosave):
 * - يتحقق من ملكية المشروع
 * - يتحقق من صحة الحقول على الخادم
 * - يحسب اكتمال الاستبيان ويحدّث حالة المشروع (draft ↔ awaiting_payment)
 */
export default handler(async (req: VercelRequest, res: VercelResponse) => {
  if (!methodGuard(req, res, ["PUT"])) return;
  const user = await requireUser(req.headers.authorization);
  await requireProfile(user.id);
  const admin = supabaseAdmin();
  const id = String(req.query.id || "");
  const project = await getOwnedProject(admin, id, user.id);

  if (project.status !== "draft" && project.status !== "awaiting_payment") {
    throw new ApiError(409, "ANSWERS_LOCKED", "لا يمكن تعديل الإجابات بعد إتمام الدفع والإنشاء.");
  }

  const parsed = answersSchema.safeParse(req.body ?? {});
  if (!parsed.success) throw new ApiError(422, "VALIDATION_ERROR", "صيغة الإجابات غير صالحة.");

  // قيود الطول على الخادم
  for (const [key, val] of Object.entries(parsed.data.answers)) {
    if (key.length > 80) throw new ApiError(422, "VALIDATION_ERROR", "مفتاح إجابة غير صالح.");
    const vals = Array.isArray(val) ? val : [val];
    for (const v of vals) if (typeof v !== "string" || v.length > 5000) {
      throw new ApiError(422, "VALIDATION_ERROR", "إجابة طويلة جدًا.");
    }
  }

  const { data: questions } = await admin
    .from("questionnaire_questions")
    .select("code, is_required, field_type")
    .eq("questionnaire_id", project.questionnaire_id ?? "")
    .order("display_order");

  const { complete, missing } = validateAnswers(questions ?? [], parsed.data.answers);
  const nextStatus =
    project.status === "awaiting_payment" && !complete
      ? "draft"
      : project.status === "draft" && complete
        ? "awaiting_payment"
        : project.status;

  const { data, error } = await admin
    .from("research_projects")
    .update({
      answers: parsed.data.answers,
      answers_complete: complete,
      status: nextStatus,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select("id, status, answers, answers_complete, updated_at")
    .single();
  if (error) return fail(res, 500, "DB_ERROR", "تعذر حفظ الإجابات.");

  ok(res, {
    project: data,
    completeness: {
      complete,
      missing,
      answered: Object.keys(parsed.data.answers).filter((k) => {
        const v = parsed.data.answers[k];
        return Array.isArray(v) ? v.length > 0 : String(v ?? "").trim() !== "";
      }).length,
      total: questions?.length ?? 0,
    },
    paid: await hasPaidPayment(admin, id),
  });
});
