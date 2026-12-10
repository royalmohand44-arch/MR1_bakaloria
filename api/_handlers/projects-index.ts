import type { VercelRequest, VercelResponse } from "@vercel/node";
import { handler, ok, fail, methodGuard, rateLimit, getClientIp, ApiError } from "../_lib/http.js";
import { supabaseAdmin, requireUser, requireProfile } from "../_lib/supabaseAdmin.js";
import { createProjectSchema } from "../../shared/validation.js";

/** قائمة أبحاث الطالب + إنشاء مشروع جديد (مسودة) */
export default handler(async (req: VercelRequest, res: VercelResponse) => {
  const user = await requireUser(req.headers.authorization);
  const profile = await requireProfile(user.id);
  const admin = supabaseAdmin();

  if (req.method === "GET") {
    const { data, error } = await admin
      .from("research_projects")
      .select("id, subject_id, title, status, answers_complete, created_at, updated_at, subjects(slug, name)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    if (error) return fail(res, 500, "DB_ERROR", "تعذر قراءة الأبحاث.");
    ok(res, { projects: data ?? [] });
    return;
  }

  if (req.method === "POST") {
    const rl = rateLimit(`create-project:${user.id}`, 10, 60_000);
    if (!rl.allowed) return fail(res, 429, "RATE_LIMITED", "محاولات كثيرة، انتظر قليلًا.", { retryAfterSec: rl.retryAfterSec });

    const parsed = createProjectSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      throw new ApiError(422, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "بيانات غير صالحة.");
    }
    const { data: subject, error: sErr } = await admin
      .from("subjects")
      .select("id, slug, name, is_active")
      .eq("slug", parsed.data.subject_slug)
      .single();
    if (sErr || !subject) throw new ApiError(404, "SUBJECT_NOT_FOUND", "المادة غير موجودة.");
    if (!subject.is_active) throw new ApiError(409, "SUBJECT_INACTIVE", "هذه المادة متوقفة حاليًا.");

    const { data: qn } = await admin
      .from("questionnaires")
      .select("id")
      .eq("subject_id", subject.id)
      .eq("is_active", true)
      .order("version", { ascending: false })
      .limit(1)
      .single();

    const { data: project, error: pErr } = await admin
      .from("research_projects")
      .insert({
        user_id: profile.id,
        subject_id: subject.id,
        questionnaire_id: qn?.id ?? null,
        title: parsed.data.title ?? "",
        status: "draft",
      })
      .select("id, subject_id, title, status, answers, answers_complete, created_at, updated_at")
      .single();
    if (pErr || !project) return fail(res, 500, "DB_ERROR", "تعذر إنشاء المشروع.");
    ok(res, { project });
    return;
  }

  methodGuard(req, res, ["GET", "POST"]);
});
