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
  ok(res, { subjects: data ?? [] });
});
