import type { VercelRequest, VercelResponse } from "@vercel/node";
import { handler, ok, fail, ApiError } from "../_lib/http.js";
import { supabaseAdmin } from "../_lib/supabaseAdmin.js";
import { getPaymentProvider } from "../_lib/payments/index.js";

/**
 * Webhook موثوق من بوابة الدفع:
 * - التحقق من التوقيع/البنية عبر المزود نفسه
 * - الحالة تُحدَّث من الخادم فقط (لا يعتمد على عودة المتصفح)
 * - معالجة idempotent: لا تُسجَّل العملية الناجحة مرتين
 */
export default handler(async (req: VercelRequest, res: VercelResponse) => {
  if ((req.method || "").toUpperCase() !== "POST") {
    res.setHeader("Allow", "POST");
    return fail(res, 405, "METHOD_NOT_ALLOWED", "POST فقط.");
  }

  const provider = getPaymentProvider();
  if (!provider.isConfigured()) {
    return fail(res, 503, "PAYMENT_PROVIDER_NOT_CONFIGURED", "بوابة الدفع غير مُفعّلة.");
  }

  const rawBody =
    (req as unknown as { rawBody?: string }).rawBody ??
    (typeof req.body === "string" ? req.body : JSON.stringify(req.body ?? {}));
  const verification = await provider.verifyWebhook(rawBody, req.headers);
  if (!verification.ok) throw new ApiError(400, "WEBHOOK_INVALID", "بيانات الـ webhook غير صالحة.");

  const admin = supabaseAdmin();
  const { data: payment, error: findErr } = await admin
    .from("payments")
    .select("id, project_id, user_id, status, amount, currency")
    .eq("provider_reference", verification.providerReference)
    .maybeSingle();
  if (findErr || !payment) throw new ApiError(404, "PAYMENT_NOT_FOUND", "العملية غير معروفة.");

  // idempotency: عملية مدفوعة سابقًا لا تُعاد
  if (payment.status === "paid") {
    return ok(res, { payment_id: payment.id, status: "paid", duplicate: true });
  }
  if (payment.status === "refunded") {
    throw new ApiError(409, "PAYMENT_REFUNDED", "العملية مستردة.");
  }

  // التحقق من المبلغ والعملية (عدم القبول بتغيير المبلغ)
  if (Number(verification.amount) !== Number(payment.amount) || verification.currency !== payment.currency) {
    await admin
      .from("payments")
      .update({ status: "failed", failure_reason: "amount_mismatch" })
      .eq("id", payment.id)
      .eq("status", "pending");
    throw new ApiError(400, "AMOUNT_MISMATCH", "المبلغ المُعاد لا يطابق الطلب.");
  }

  const newStatus = verification.status === "paid" ? "paid" : "failed";
  // انتقال pending فقط — لا يمكن استبدال حالة نهائية
  const { data: updated, error: upErr } = await admin
    .from("payments")
    .update({
      status: newStatus,
      failure_reason: verification.failureReason ?? null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", payment.id)
    .eq("status", "pending")
    .select("id, status")
    .maybeSingle();
  if (upErr) throw new ApiError(500, "DB_ERROR", "تعذر تحديث حالة الدفع.");

  if (!updated && newStatus === "paid") {
    // سباق محتمل مع webhook مكرر
    return ok(res, { payment_id: payment.id, status: "paid", duplicate: true });
  }

  if (newStatus === "paid") {
    // تفعيل البحث فور التأكيد الموثوق
    await admin
      .from("research_projects")
      .update({ status: "paid", updated_at: new Date().toISOString() })
      .eq("id", payment.project_id)
      .in("status", ["awaiting_payment", "draft"]);
  }

  ok(res, { payment_id: payment.id, status: newStatus });
});
