import type { CreateOrderInput, CreateOrderResult, PaymentProvider, WebhookVerification } from "./types.js";
import { ApiError } from "../http.js";

/**
 * المزود الافتراضي: الدفع غير مُفعّل.
 * لا يوهم الطالب بأي عملية دفع — يعيد رسالة إعداد واضحة.
 */
export class NullPaymentProvider implements PaymentProvider {
  name = "unconfigured";
  isConfigured(): boolean {
    return false;
  }
  async createOrder(_input: CreateOrderInput): Promise<CreateOrderResult> {
    throw new ApiError(
      503,
      "PAYMENT_PROVIDER_NOT_CONFIGURED",
      "بوابة الدفع غير مُفعّلة بعد. يجب على إدارة المنصة إعداد بيانات مزود الدفع قبل تفعيل المدفوعات.",
    );
  }
  async verifyWebhook(): Promise<WebhookVerification> {
    throw new ApiError(503, "PAYMENT_PROVIDER_NOT_CONFIGIFIED", "بوابة الدفع غير مُفعّلة.");
  }
}
