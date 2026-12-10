import type { PaymentProvider } from "./types.js";
import { NullPaymentProvider } from "./nullProvider.js";
import { MockPaymentProvider } from "./mockProvider.js";

export * from "./types.js";

const nullProvider = new NullPaymentProvider();
const mockProvider = new MockPaymentProvider();

/**
 * سجل المزودات: لإضافة بوابة مصرية (مثل Paymob/ValU) لاحقًا
 * يكفي تنفيذ PaymentProvider وتسجيله هنا دون إعادة بناء التطبيق.
 */
export function getPaymentProvider(): PaymentProvider {
  const name = (process.env.PAYMENT_PROVIDER || "").toLowerCase();
  if (name === "mock" && mockProvider.isConfigured()) return mockProvider;
  return nullProvider;
}

export function paymentProviderStatus(): { provider: string; configured: boolean; notice: string } {
  const p = getPaymentProvider();
  return {
    provider: p.name,
    configured: p.isConfigured(),
    notice: p.isConfigured()
      ? "بوابة الدفع مُفعّلة."
      : "الدفع غير مُفعّل: بيانات مزود الدفع لم تُضبط بعد. لن يستطيع الطالب إنشاء بحث مدفوع قبل تفعيل الدفع والتحقق من العملية على الخادم.",
  };
}
