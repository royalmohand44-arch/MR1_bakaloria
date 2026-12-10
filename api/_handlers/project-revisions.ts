import type { VercelRequest, VercelResponse } from "@vercel/node";
import { handler, ok, fail, methodGuard, ApiError } from "../_lib/http.js";
import { supabaseAdmin, requireUser, requireProfile } from "../_lib/supabaseAdmin.js";
import { getOwnedProject } from "../_lib/project.js";
import { researchContentSchema } from "../../shared/validation.js";

/**
 * نسخ المحرر: يُنشئ الخادم نسخة عند كل حفظ رئيسي،
 * ويمكن استعادة أي نسخة سابقة.
 */
export default handler(async (req: VercelRequest, res: VercelResponse) => {
  const user = await requireUser(req.headers.authorization);
  await requireProfile(user.id);
  const admin = supabaseAdmin();
  const id = String(req.query.id || "");
  const project = await getOwnedProject(admin, id, user.id);

  if (req.method === "GET") {
    const { data } = await admin
      .from("research_revisions")
      .select("id, project_id, label, created_at")
      .eq("project_id", id)
      .order("created_at", { ascending: false })
      .limit(20);
    ok(res, { revisions: data ?? [] });
    return;
  }

  if (req.method === "POST") {
    const action = (req.body as { action?: string })?.action;
    if (action === "snapshot") {
      if (!project.generated_content) throw new ApiError(409, "NO_CONTENT", "لا يوجد محتوى.");
      const { data } = await admin
        .from("research_revisions")
        .insert({ project_id: id, content: project.generated_content, label: "نسخة يدوية" })
        .select("id, label, created_at")
        .single();
      ok(res, { revision: data });
      return;
    }
    if (action === "restore") {
      const revId = String((req.body as { revision_id?: string })?.revision_id || "");
      const { data: rev } = await admin
        .from("research_revisions")
        .select("id, content")
        .eq("id", revId)
        .eq("project_id", id)
        .single();
      if (!rev) throw new ApiError(404, "REVISION_NOT_FOUND", "النسخة غير موجودة.");
      const parsed = researchContentSchema.safeParse(rev.content);
      if (!parsed.success) throw new ApiError(422, "VALIDATION_ERROR", "محتوى النسخة غير صالح.");
      // حفظ نسخة أمان قبل الاستعادة
      if (project.generated_content) {
        await admin.from("research_revisions").insert({
          project_id: id,
          content: project.generated_content,
          label: "قبل الاستعادة",
        });
      }
      const { data: saved, error } = await admin
        .from("research_projects")
        .update({ generated_content: rev.content, updated_at: new Date().toISOString() })
        .eq("id", id)
        .select("id, generated_content, updated_at")
        .single();
      if (error) return fail(res, 500, "DB_ERROR", "تعذر الاستعادة.");
      ok(res, { project: saved });
      return;
    }
    throw new ApiError(422, "VALIDATION_ERROR", "إجراء غير معروف.");
  }

  methodGuard(req, res, ["GET", "POST"]);
});
