import type { VercelRequest, VercelResponse } from "@vercel/node";
import { handler, ok, fail, ApiError } from "../_lib/http.js";
import { supabaseAdmin, requireAdmin, audit } from "../_lib/supabaseAdmin.js";

export default handler(async (req: VercelRequest, res: VercelResponse) => {
  const { user } = await requireAdmin(req.headers.authorization);
  const admin = supabaseAdmin();

  if (req.method === "GET") {
    const search = String(req.query.q || "").trim();
    let q = admin
      .from("profiles")
      .select("id, full_name, email, role, is_suspended, created_at, research_projects(id)")
      .order("created_at", { ascending: false })
      .limit(100);
    if (search) q = q.or(`full_name.ilike.%${search}%,email.ilike.%${search}%`);
    const { data, error } = await q;
    if (error) return fail(res, 500, "DB_ERROR", "تعذر قراءة الطلاب.");
    ok(res, {
      students: (data ?? []).map((s) => ({
        ...s,
        projects_count: (s.research_projects as unknown[] | undefined)?.length ?? 0,
        research_projects: undefined,
      })),
    });
    return;
  }

  if (req.method === "POST") {
    const body = req.body as { action?: string; student_id?: string };
    const target = String(body.student_id || "");
    if (!target) throw new ApiError(422, "VALIDATION_ERROR", "student_id مطلوب.");
    if (target === user.id) throw new ApiError(400, "SELF_ACTION", "لا يمكنك تعديل حسابك من هنا.");

    if (body.action === "suspend" || body.action === "reactivate") {
      const suspend = body.action === "suspend";
      const { error } = await admin
        .from("profiles")
        .update({ is_suspended: suspend })
        .eq("id", target)
        .eq("role", "student");
      if (error) return fail(res, 500, "DB_ERROR", "تعذر تحديث الحساب.");
      await audit(user.id, suspend ? "suspend_student" : "reactivate_student", { target });
      ok(res, { student_id: target, is_suspended: suspend });
      return;
    }
    throw new ApiError(422, "VALIDATION_ERROR", "إجراء غير معروف.");
  }

  fail(res, 405, "METHOD_NOT_ALLOWED", "طريقة غير مسموح بها.");
});
