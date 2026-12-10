import type { VercelRequest, VercelResponse } from "@vercel/node";
import { handler, ok, fail, methodGuard, ApiError } from "../_lib/http.js";
import { supabaseAdmin, requireUser, requireProfile } from "../_lib/supabaseAdmin.js";

/** حالة عملية دفع — الطالب يرى عملياته فقط */
export default handler(async (req: VercelRequest, res: VercelResponse) => {
  if (!methodGuard(req, res, ["GET"])) return;
  const user = await requireUser(req.headers.authorization);
  const profile = await requireProfile(user.id);
  const id = String(req.query.id || "");

  const { data, error } = await supabaseAdmin()
    .from("payments")
    .select("user_id, id, project_id, provider, provider_reference, amount, currency, status, failure_reason, created_at, updated_at")
    .eq("id", id)
    .single();
  if (error || !data) throw new ApiError(404, "PAYMENT_NOT_FOUND", "العملية غير موجودة.");
  if (data.user_id !== profile.id && profile.role !== "admin") {
    throw new ApiError(404, "PAYMENT_NOT_FOUND", "العملية غير موجودة.");
  }
  const { user_id: _omit, ...payment } = data;
  ok(res, { payment });
});
