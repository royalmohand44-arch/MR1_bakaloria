import crypto from "node:crypto";
import type { CreateOrderInput, CreateOrderResult, PaymentProvider, WebhookVerification } from "./types.js";
import { ApiError } from "../http.js";
import { getEnv } from "../env.js";

/**
 * مزود تجريبي للتطوير المحلي فقط — لا يعمل في الإنتاج إطلاقًا.
 * لا يُخصم أي مبلغ؛ العمليات تُسجَّل كـ "تجريبية" بوضوح.
 * التحقق من الـ webhook عبر HMAC-SHA256 برأس X-MR1-Signature.
 */
export class MockPaymentProvider implements PaymentProvider {
  name = "mock";

  isConfigured(): boolean {
    return (
      process.env.PAYMENT_PROVIDER === "mock" &&
      process.env.NODE_ENV !== "production" &&
      !!getEnv().paymentWebhookSecret
    );
  }

  async createOrder(input: CreateOrderInput): Promise<CreateOrderResult> {
    if (!this.isConfigured()) {
      throw new ApiError(503, "PAYMENT_PROVIDER_NOT_CONFIGURED", "المزود التجريبي متاح في التطوير المحلي فقط.");
    }
    const providerReference = `mock_${crypto.randomUUID()}`;
    return {
      providerReference,
      redirectUrl: `${getEnv().appUrl}/pay/mock?ref=${encodeURIComponent(providerReference)}`,
      raw: { sandbox: true, note: "بيئة تجريبية — لا يتم خصم أي مبلغ" },
    };
  }

  async verifyWebhook(
    rawBody: string,
    headers: Record<string, string | string[] | undefined>,
  ): Promise<WebhookVerification> {
    const env = getEnv();
    const sig = String(headers["x-mr1-signature"] || "");
    const expected = crypto.createHmac("sha256", env.paymentWebhookSecret).update(rawBody).digest("hex");
    const provided = Buffer.from(sig);
    const wanted = Buffer.from(expected);
    if (provided.length !== wanted.length || !crypto.timingSafeEqual(provided, wanted)) {
      return {
        ok: false,
        reference: "",
        providerReference: "",
        status: "failed",
        amount: 0,
        currency: "",
        failureReason: "bad_signature",
      };
    }
    const payload = JSON.parse(rawBody) as {
      reference: string;
      provider_reference: string;
      status: "paid" | "failed";
      amount: number;
      currency: string;
      failure_reason?: string;
    };
    return {
      ok: true,
      reference: payload.reference,
      providerReference: payload.provider_reference,
      status: payload.status,
      amount: Number(payload.amount),
      currency: payload.currency,
      failureReason: payload.failure_reason,
    };
  }
}

/** يُنشئ توقيعًا صالحاً لاختبارات الوحدة والـ webhook المحلي */
export function mockSign(rawBody: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
}
