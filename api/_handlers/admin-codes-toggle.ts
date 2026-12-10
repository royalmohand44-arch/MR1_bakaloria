import type { VercelRequest, VercelResponse } from "@vercel/node";
import { handler, ok, methodGuard, rateLimit, fail, getClientIp, ApiError } from "../_lib/http.js";
import { supabaseAdmin, requireAdmin, audit } from "../_lib/supabaseAdmin.js";

/** تعطيل/تفعيل كود (للإدارة فقط) */
export default handler(async (req: VercelRequest, res: VercelResponse) => {
  if (!methodGuard(req, res, ["POST"])) return;
  const rl = rateLimit(`admin-codes-toggle:${getClientIp(req)}`, 30, 60_000);
  if (!rl.allowed) return fail(res, 429, "RATE_LIMITED", "طلبات كثيرة جدًا.", { retryAfterSec: rl.retryAfterSec });

  const { profile } = await requireAdmin(req.headers.authorization);
  const id = String(req.query.id || "");
  const isActive = Boolean((req.body as { is_active?: boolean } | undefined)?.is_active);

  const { data, error } = await supabaseAdmin()
    .from("activation_codes")
    .update({ is_active: isActive })
    .eq("id", id)
    .select("id, code, is_active")
    .single();
  if (error || !data) throw new ApiError(404, "NOT_FOUND", "الكود غير موجود.");

  await audit(profile.id, "codes.toggle", { code_id: id, is_active: isActive });
  ok(res, { code: data });
});
