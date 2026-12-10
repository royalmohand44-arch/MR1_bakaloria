export interface CreateOrderInput {
  amount: number;
  currency: string;
  /** مرجع داخلي فريد للمشروع/الطلب */
  reference: string;
  description: string;
  customer: { id: string; email: string; name: string };
  returnUrl: string;
}

export interface CreateOrderResult {
  providerReference: string;
  /** رابط تحويل الطالب لبوابة الدفع إن وُجد */
  redirectUrl?: string;
  raw?: unknown;
}

export interface WebhookVerification {
  ok: boolean;
  reference: string;
  providerReference: string;
  status: "paid" | "failed";
  amount: number;
  currency: string;
  failureReason?: string;
}

export interface PaymentProvider {
  name: string;
  isConfigured(): boolean;
  createOrder(input: CreateOrderInput): Promise<CreateOrderResult>;
  /** يتحقق من توقيع/بنية الـ webhook بشكل موثوق (لا نعتمد على عودة المتصفح) */
  verifyWebhook(rawBody: string, headers: Record<string, string | string[] | undefined>): Promise<WebhookVerification>;
}
