import type { VercelRequest, VercelResponse } from "@vercel/node";
import { handler, ok, fail, ApiError } from "../_lib/http.js";
import { supabaseAdmin, requireAdmin, audit } from "../_lib/supabaseAdmin.js";

export default handler(async (req: VercelRequest, res: VercelResponse) => {
  const { user } = await requireAdmin(req.headers.authorization);
  const admin = supabaseAdmin();

  if (req.method === "GET") {
    const status = String(req.query.status || "").trim();
    let q = admin
      .from("payments")
      .select("id, project_id, user_id, provider, provider_reference, amount, currency, status, failure_reason, created_at, updated_at, profiles(full_name, email), research_projects(title)")
      .order("created_at", { ascending: false })
      .limit(100);
    if (status && ["pending", "paid", "failed", "refunded"].includes(status)) q = q.eq("status", status);
    const { data, error } = await q;
    if (error) return fail(res, 500, "DB_ERROR", "تعذر قراءة المدفوعات.");
    ok(res, { payments: data ?? [] });
    return;
  }

  if (req.method === "POST") {
    // استرداد: لا يُنفَّذ إلا عبر بوابة الدفع — هنا نسجّل الطلب فقط بوضوح
    const body = req.body as { action?: string; payment_id?: string };
    if (body.action === "refund") {
      throw new ApiError(
        501,
        "REFUND_VIA_PROVIDER",
        "الاسترداد يتم عبر بوابة الدفع نفسها؛ لا يمكن تغيير حالة الدفع يدويًا بشكل يتجاوز التحقق الموثوق.",
      );
    }
    throw new ApiError(422, "VALIDATION_ERROR", "إجراء غير معروف.");
  }

  fail(res, 405, "METHOD_NOT_ALLOWED", "طريقة غير مسموح بها.");
});
