import type { VercelRequest, VercelResponse } from "@vercel/node";
import { handler, ok } from "../_lib/http";
import { missingSetup, missingAiSetup, getEnv } from "../_lib/env";
import { paymentProviderStatus } from "../_lib/payments";

export default handler(async (_req: VercelRequest, res: VercelResponse) => {
  const pay = paymentProviderStatus();
  ok(res, {
    service: "mr1-research-studio-api",
    time: new Date().toISOString(),
    supabase: { configured: missingSetup().length === 0, missing: missingSetup() },
    ai: { configured: missingAiSetup().length === 0, model: getEnv().geminiModel },
    payments: pay,
  });
});
