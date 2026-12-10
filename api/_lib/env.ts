export interface ServerEnv {
  supabaseUrl: string;
  supabaseServiceKey: string;
  geminiApiKey: string;
  geminiModel: string;
  paymentProvider: string;
  paymentProviderSecret: string;
  paymentWebhookSecret: string;
  appUrl: string;
}

export function getEnv(): ServerEnv {
  return {
    supabaseUrl: process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "",
    supabaseServiceKey: process.env.SUPABASE_SERVICE_ROLE_KEY || "",
    geminiApiKey:
      process.env.GEMINI_API_KEY || process.env.GEMINI_SCRET_KEY || process.env.GEMINI_SECRET_KEY || process.env.GEMINI_KEY || "",
    geminiModel: process.env.GEMINI_MODEL || "gemini-2.5-flash",
    paymentProvider: (process.env.PAYMENT_PROVIDER || "").toLowerCase(),
    paymentProviderSecret: process.env.PAYMENT_PROVIDER_SECRET || "",
    paymentWebhookSecret: process.env.PAYMENT_WEBHOOK_SECRET || "",
    appUrl: process.env.APP_URL || "http://localhost:5173",
  };
}

/** إعدادات ناقصة = الخادم يعمل لكنه يرفض العمليات الحساسة برسالة واضحة */
export function missingSetup(): string[] {
  const env = getEnv();
  const missing: string[] = [];
  if (!env.supabaseUrl) missing.push("SUPABASE_URL");
  if (!env.supabaseServiceKey) missing.push("SUPABASE_SERVICE_ROLE_KEY");
  return missing;
}

export function missingAiSetup(): string[] {
  const env = getEnv();
  return env.geminiApiKey ? [] : ["GEMINI_API_KEY (أو GEMINI_SCRET_KEY)"];
}
