import type { VercelRequest, VercelResponse } from "@vercel/node";
import { handler, ok, fail, rateLimit, ApiError } from "../_lib/http.js";
import { supabaseAdmin, requireUser, requireProfile } from "../_lib/supabaseAdmin.js";
import { getOwnedProject, hasPaidPayment } from "../_lib/project.js";
import { generateResearch } from "../_lib/gemini.js";
import type { Answers, QuestionnaireQuestion } from "../../shared/types.js";

/**
 * إنشاء البحث بـ Gemini:
 * - لا يعمل إلا بعد دفع ناجح موثق على الخادم
 * - قفل ذري يمنع الإنشاء المزدوج عند إعادة إرسال الطلب
 * - يسجل استهلاك النموذج
 */
export default handler(async (req: VercelRequest, res: VercelResponse) => {
  if ((req.method || "").toUpperCase() !== "POST") {
    res.setHeader("Allow", "POST");
    return fail(res, 405, "METHOD_NOT_ALLOWED", "POST فقط.");
  }
  const user = await requireUser(req.headers.authorization);
  await requireProfile(user.id);
  const admin = supabaseAdmin();
  const id = String(req.query.id || "");
  const project = await getOwnedProject(admin, id, user.id);

  const rl = rateLimit(`generate:${user.id}`, 5, 300_000);
  if (!rl.allowed) {
    return fail(res, 429, "RATE_LIMITED", "محاولات إنشاء كثيرة، انتظر بضع دقائق.", { retryAfterSec: rl.retryAfterSec });
  }

  if (!project.answers_complete) throw new ApiError(409, "ANSWERS_INCOMPLETE", "أكمل الاستبيان أولًا.");
  if (!(await hasPaidPayment(admin, project.id))) {
    throw new ApiError(402, "PAYMENT_REQUIRED", "يجب إتمام الدفع والتحقق من نجاح العملية قبل إنشاء البحث.");
  }
  if (project.status === "generating") {
    throw new ApiError(409, "GENERATION_IN_PROGRESS", "الإنشاء جارٍ حاليًا، انتظر اكتماله.");
  }
  if (project.status === "generated" && project.generated_content && !(req.body as { regenerate?: boolean })?.regenerate) {
    return ok(res, { project, already: true });
  }

  // قفل ذري: الانتقال إلى generating يفشل إن كان هناك إنشاء جارٍ
  const { data: claimed } = await admin
    .from("research_projects")
    .update({ status: "generating", generation_error: null, updated_at: new Date().toISOString() })
    .eq("id", project.id)
    .in("status", ["paid", "failed", "generated"])
    .select("id")
    .maybeSingle();
  if (!claimed) throw new ApiError(409, "GENERATION_IN_PROGRESS", "تعذر بدء الإنشاء — تحقق من حالة المشروع.");

  try {
    const { data: subject } = await admin
      .from("subjects")
      .select("name, language")
      .eq("id", project.subject_id)
      .single();
    const { data: questions } = await admin
      .from("questionnaire_questions")
      .select("*")
      .eq("questionnaire_id", project.questionnaire_id ?? "")
      .order("display_order");

    const result = await generateResearch({
      subjectName: subject?.name ?? "",
      language: (subject?.language === "en" ? "en" : "ar") as "ar" | "en",
      title: project.title || (Object.values(project.answers)[0] as string) || "بحث",
      questions: (questions ?? []) as QuestionnaireQuestion[],
      answers: project.answers as Answers,
    });

    // حفظ نسخة قبل الاستبدال (استعادة لاحقًا)
    if (project.generated_content) {
      await admin.from("research_revisions").insert({
        project_id: project.id,
        content: project.generated_content,
        label: "قبل إعادة الإنشاء",
      });
    }

    const { data: saved, error: saveErr } = await admin
      .from("research_projects")
      .update({
        generated_content: result.content,
        title: project.title || result.content.title,
        status: "generated",
        generation_error: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", project.id)
      .select("id, title, status, generated_content, updated_at")
      .single();
    if (saveErr || !saved) throw new ApiError(500, "DB_ERROR", "تعذر حفظ البحث.");

    await admin.from("ai_usage_logs").insert({
      user_id: user.id,
      project_id: project.id,
      model: result.model,
      input_tokens: result.inputTokens,
      output_tokens: result.outputTokens,
      estimated_cost: null,
      status: "success",
    });

    ok(res, { project: saved });
  } catch (err) {
    const message = err instanceof ApiError ? err.message : "تعذر إنشاء البحث.";
    const code = err instanceof ApiError ? err.code : "AI_ERROR";
    await admin
      .from("research_projects")
      .update({ status: "failed", generation_error: message, updated_at: new Date().toISOString() })
      .eq("id", project.id);
    await admin.from("ai_usage_logs").insert({
      user_id: user.id,
      project_id: project.id,
      model: process.env.GEMINI_MODEL || "gemini-2.5-flash",
      status: "error",
      error: message.slice(0, 500),
    });
    fail(res, err instanceof ApiError ? err.status : 502, code, message);
  }
});
