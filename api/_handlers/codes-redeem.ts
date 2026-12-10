import type { VercelRequest, VercelResponse } from "@vercel/node";
import { handler, ok, methodGuard, rateLimit, fail, getClientIp, ApiError } from "../_lib/http.js";
import { supabaseAdmin, requireUser, requireProfile } from "../_lib/supabaseAdmin.js";
import { performRedeem } from "../_lib/codes.js";
import { redeemCodeSchema } from "../../shared/validation.js";

/** استرداد كود تفعيل — يمنح الأرصدة ويُفعّل المشروع مباشرة إن تم تمريره */
export default handler(async (req: VercelRequest, res: VercelResponse) => {
  if (!methodGuard(req, res, ["POST"])) return;
  const rl = rateLimit(`codes-redeem:${getClientIp(req)}`, 10, 60_000);
  if (!rl.allowed) return fail(res, 429, "RATE_LIMITED", "طلبات كثيرة جدًا، حاول بعد قليل.", { retryAfterSec: rl.retryAfterSec });

  const user = await requireUser(req.headers.authorization);
  const profile = await requireProfile(user.id);
  if (profile.is_suspended) throw new ApiError(403, "SUSPENDED", "الحساب معلّق.");

  const parsed = redeemCodeSchema.safeParse(req.body ?? {});
  if (!parsed.success) throw new ApiError(422, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "بيانات غير صالحة.");

  const result = await performRedeem(supabaseAdmin(), user.id, parsed.data.code, parsed.data.project_id);
  ok(res, result);
});
