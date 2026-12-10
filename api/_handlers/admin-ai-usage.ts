import type { VercelRequest, VercelResponse } from "@vercel/node";
import { handler, ok, fail } from "../_lib/http.js";
import { supabaseAdmin, requireAdmin } from "../_lib/supabaseAdmin.js";

export default handler(async (req: VercelRequest, res: VercelResponse) => {
  await requireAdmin(req.headers.authorization);
  const admin = supabaseAdmin();

  const [logs, settings] = await Promise.all([
    admin
      .from("ai_usage_logs")
      .select("id, user_id, project_id, model, input_tokens, output_tokens, estimated_cost, status, error, created_at, profiles(full_name, email)")
      .order("created_at", { ascending: false })
      .limit(100),
    admin.from("system_settings").select("setting_key, setting_value").in("setting_key", [
      "gemini_model",
      "ai_daily_limit_per_user",
      "gemini_price_per_1k_input",
      "gemini_price_per_1k_output",
    ]),
  ]);
  if (logs.error) return fail(res, 500, "DB_ERROR", "تعذر قراءة السجل.");

  const limits: Record<string, unknown> = {};
  for (const s of settings.data ?? []) limits[s.setting_key] = s.setting_value;

  ok(res, { logs: logs.data ?? [], limits });
});
