import type { VercelRequest, VercelResponse } from "@vercel/node";
import { handler, ok, fail, ApiError } from "../_lib/http.js";
import { supabaseAdmin, requireAdmin, audit } from "../_lib/supabaseAdmin.js";
import { z } from "zod";

const updateSchema = z.object({
  setting_key: z.string().min(1).max(80),
  setting_value: z.unknown(),
});

export default handler(async (req: VercelRequest, res: VercelResponse) => {
  const { user } = await requireAdmin(req.headers.authorization);
  const admin = supabaseAdmin();

  if (req.method === "GET") {
    const { data, error } = await admin.from("system_settings").select("*").order("setting_key");
    if (error) return fail(res, 500, "DB_ERROR", "تعذر قراءة الإعدادات.");
    ok(res, { settings: data ?? [] });
    return;
  }

  if (req.method === "PUT") {
    const parsed = updateSchema.safeParse(req.body ?? {});
    if (!parsed.success) throw new ApiError(422, "VALIDATION_ERROR", "بيانات غير صالحة.");
    const { data, error } = await admin
      .from("system_settings")
      .upsert({ setting_key: parsed.data.setting_key, setting_value: parsed.data.setting_value as never })
      .select("setting_key, setting_value, updated_at")
      .single();
    if (error) return fail(res, 500, "DB_ERROR", "تعذر الحفظ.");
    await audit(user.id, "update_setting", { key: parsed.data.setting_key });
    ok(res, { setting: data });
    return;
  }

  fail(res, 405, "METHOD_NOT_ALLOWED", "طريقة غير مسموح بها.");
});
