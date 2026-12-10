import type { VercelRequest, VercelResponse } from "@vercel/node";
import { handler, ok, fail, ApiError } from "../_lib/http.js";
import { supabaseAdmin, requireAdmin, audit } from "../_lib/supabaseAdmin.js";
import { z } from "zod";

const updateSchema = z.object({
  subject_id: z.string().uuid(),
  price: z.number().min(0).max(100000).optional(),
  is_active: z.boolean().optional(),
});

export default handler(async (req: VercelRequest, res: VercelResponse) => {
  const { user } = await requireAdmin(req.headers.authorization);
  const admin = supabaseAdmin();

  if (req.method === "GET") {
    const { data, error } = await admin
      .from("subjects")
      .select("id, slug, name, name_en, description, price, currency, is_active, language, research_projects(id)");
    if (error) return fail(res, 500, "DB_ERROR", "تعذر قراءة المواد.");
    ok(res, {
      subjects: (data ?? []).map((s) => ({
        ...s,
        projects_count: (s.research_projects as unknown[] | undefined)?.length ?? 0,
        research_projects: undefined,
      })),
    });
    return;
  }

  if (req.method === "PATCH") {
    const parsed = updateSchema.safeParse(req.body ?? {});
    if (!parsed.success) throw new ApiError(422, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "بيانات غير صالحة.");
    const update: Record<string, unknown> = {};
    if (parsed.data.price !== undefined) update.price = parsed.data.price;
    if (parsed.data.is_active !== undefined) update.is_active = parsed.data.is_active;
    const { data, error } = await admin
      .from("subjects")
      .update(update)
      .eq("id", parsed.data.subject_id)
      .select("id, slug, name, price, is_active")
      .single();
    if (error) return fail(res, 500, "DB_ERROR", "تعذر التحديث.");
    await audit(user.id, "update_subject", { subject_id: parsed.data.subject_id, update });
    ok(res, { subject: data });
    return;
  }

  fail(res, 405, "METHOD_NOT_ALLOWED", "طريقة غير مسموح بها.");
});
