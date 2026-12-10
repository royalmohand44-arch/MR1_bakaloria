import type { VercelRequest, VercelResponse } from "@vercel/node";
import { handler, ok, methodGuard, rateLimit, fail, getClientIp, ApiError } from "../_lib/http.js";
import { supabaseAdmin, requireUser, requireProfile } from "../_lib/supabaseAdmin.js";
import { performRedeem, performActivation } from "../_lib/codes.js";
import { activateSchema } from "../../shared/validation.js";

/**
 * تفعيل مشروع برقم مساره:
 * - مع كود: استرداد الكود + تفعيل المشروع في عملية واحدة
 * - بدون كود: استهلاك رصيد موجود لدى الطالب
 */
export default handler(async (req: VercelRequest, res: VercelResponse) => {
  if (!methodGuard(req, res, ["POST"])) return;
  const rl = rateLimit(`project-activate:${getClientIp(req)}`, 10, 60_000);
  if (!rl.allowed) return fail(res, 429, "RATE_LIMITED", "طلبات كثيرة جدًا، حاول بعد قليل.", { retryAfterSec: rl.retryAfterSec });

  const user = await requireUser(req.headers.authorization);
  const profile = await requireProfile(user.id);
  if (profile.is_suspended) throw new ApiError(403, "SUSPENDED", "الحساب معلّق.");

  const projectId = String(req.query.id || "");
  const parsed = activateSchema.safeParse(req.body ?? {});
  if (!parsed.success) throw new ApiError(422, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "بيانات غير صالحة.");

  const admin = supabaseAdmin();
  if (parsed.data.code) {
    const result = await performRedeem(admin, user.id, parsed.data.code, projectId);
    if (!result.activated) {
      throw new ApiError(409, "CODE_NOT_FOR_PROJECT", "تمت إضافة الكود إلى رصيدك لكنه لا يغطي هذا البحث — استخدم رصيدًا مناسبًا للمادة.");
    }
    ok(res, result);
    return;
  }

  const result = await performActivation(admin, user.id, projectId);
  ok(res, result);
});
