import type { VercelRequest, VercelResponse } from "@vercel/node";
import { handler, ok, methodGuard, rateLimit, fail, getClientIp } from "../_lib/http.js";
import { supabaseAdmin } from "../_lib/supabaseAdmin.js";

export default handler(async (req: VercelRequest, res: VercelResponse) => {
  if (!methodGuard(req, res, ["GET"])) return;
  const rl = rateLimit(`subjects:${getClientIp(req)}`, 60, 60_000);
  if (!rl.allowed) return fail(res, 429, "RATE_LIMITED", "طلبات كثيرة جدًا، حاول بعد قليل.", { retryAfterSec: rl.retryAfterSec });

  const { data, error } = await supabaseAdmin()
    .from("subjects")
    .select("id, slug, name, name_en, description, price, currency, is_active, language")
    .eq("is_active", true)
    .order("slug");
  if (error) return fail(res, 500, "DB_ERROR", "تعذر قراءة المواد.");

  const { data: settings } = await supabaseAdmin()
    .from("system_settings")
    .select("setting_key, setting_value")
    .in("setting_key", ["package_price_cents", "transfer_number", "whatsapp_number"]);
  const map = new Map((settings ?? []).map((s) => [s.setting_key, s.setting_value]));

  ok(res, {
    subjects: data ?? [],
    package_price_cents: Number(map.get("package_price_cents") ?? 14900),
    transfer_number: String(map.get("transfer_number") ?? "01013409819"),
    whatsapp_number: String(map.get("whatsapp_number") ?? "201228387319"),
  });
});
