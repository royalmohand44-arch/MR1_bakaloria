import type { VercelRequest, VercelResponse } from "@vercel/node";

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export { rateLimit } from "./ratelimit.js";

export function json(res: VercelResponse, status: number, data: unknown): void {
  res.status(status).json(data);
}

export function ok(res: VercelResponse, data: unknown = { ok: true }): void {
  json(res, 200, data);
}

export function fail(
  res: VercelResponse,
  status: number,
  code: string,
  message: string,
  extra?: Record<string, unknown>,
): void {
  json(res, status, { error: { code, message, ...extra } });
}

export function methodGuard(req: VercelRequest, res: VercelResponse, allowed: string[]): boolean {
  const m = (req.method || "GET").toUpperCase();
  if (!allowed.includes(m)) {
    res.setHeader("Allow", allowed.join(", "));
    fail(res, 405, "METHOD_NOT_ALLOWED", "الطريقة غير مسموح بها لهذا المسار.");
    return false;
  }
  return true;
}

/** يغلف معالجًا بأمان: يعالج الأخطاء دون تسريب تفاصيل حساسة */
export function handler(
  fn: (req: VercelRequest, res: VercelResponse) => Promise<void> | void,
): (req: VercelRequest, res: VercelResponse) => Promise<void> {
  return async (req, res) => {
    try {
      await fn(req, res);
    } catch (err) {
      if (err instanceof ApiError) {
        fail(res, err.status, err.code, err.message);
        return;
      }
      // لا نعرض تفاصيل الخطأ الداخلية
      console.error("[api] unhandled error:", err instanceof Error ? err.message : err);
      fail(res, 500, "INTERNAL_ERROR", "حدث خطأ غير متوقع في الخادم.");
    }
  };
}

export function getClientIp(req: VercelRequest): string {
  const fwd = req.headers["x-forwarded-for"];
  const ip = Array.isArray(fwd) ? fwd[0] : fwd;
  return (ip || req.socket?.remoteAddress || "unknown").toString().split(",")[0].trim();
}
