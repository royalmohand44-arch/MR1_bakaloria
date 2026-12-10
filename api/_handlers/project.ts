import type { VercelRequest, VercelResponse } from "@vercel/node";
import { handler, ok, fail, methodGuard, ApiError } from "../_lib/http.js";
import { supabaseAdmin, requireUser, requireProfile } from "../_lib/supabaseAdmin.js";
import { getOwnedProject } from "../_lib/project.js";
import { projectUpdateSchema } from "../../shared/validation.js";

/** تفاصيل مشروع / تعديل (العنوان ومحتوى المحرر) / حذف مسودة */
export default handler(async (req: VercelRequest, res: VercelResponse) => {
  const user = await requireUser(req.headers.authorization);
  const profile = await requireProfile(user.id);
  const admin = supabaseAdmin();
  const id = String(req.query.id || "");
  const isAdmin = profile.role === "admin";

  if (req.method === "GET") {
    const project = await getOwnedProject(admin, id, user.id, { allowAdmin: isAdmin });
    const { data: subject } = await admin
      .from("subjects")
      .select("id, slug, name, price, currency, language")
      .eq("id", project.subject_id)
      .single();
    ok(res, { project, subject });
    return;
  }

  if (req.method === "PATCH") {
    const project = await getOwnedProject(admin, id, user.id, { allowAdmin: isAdmin });
    const parsed = projectUpdateSchema.safeParse(req.body ?? {});
    if (!parsed.success) throw new ApiError(422, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "بيانات غير صالحة.");
    if (project.status === "generating") throw new ApiError(409, "GENERATION_IN_PROGRESS", "الإنشاء جارٍ حاليًا.");

    const update: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (parsed.data.title !== undefined) update.title = parsed.data.title;
    if (parsed.data.generated_content !== undefined) {
      if (!project.generated_content) throw new ApiError(409, "NO_CONTENT", "لا يوجد محتوى للتعديل بعد.");
      update.generated_content = parsed.data.generated_content;
    }
    const { data, error } = await admin
      .from("research_projects")
      .update(update)
      .eq("id", id)
      .select("id, title, status, generated_content, updated_at")
      .single();
    if (error) return fail(res, 500, "DB_ERROR", "تعذر الحفظ.");
    ok(res, { project: data });
    return;
  }

  if (req.method === "DELETE") {
    const project = await getOwnedProject(admin, id, user.id, { allowAdmin: isAdmin });
    if (!["draft", "awaiting_payment"].includes(project.status) && !isAdmin) {
      throw new ApiError(409, "DELETE_NOT_ALLOWED", "لا يمكن حذف مشروع مدفوع أو مكتمل.");
    }
    const { error } = await admin.from("research_projects").delete().eq("id", id);
    if (error) return fail(res, 500, "DB_ERROR", "تعذر الحذف.");
    ok(res, { deleted: true });
    return;
  }

  methodGuard(req, res, ["GET", "PATCH", "DELETE"]);
});
