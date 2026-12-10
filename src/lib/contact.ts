/** معلومات الدفع والتواصل — الدفع يدوي (تحويل) ثم كود تفعيل */
export const TRANSFER_NUMBER = "01013409819";
export const WHATSAPP_NUMBER = "201228387319";

export function whatsappLink(message = "مرحبًا، عايز أطلب خدمة مشروع بحثي."): string {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}
