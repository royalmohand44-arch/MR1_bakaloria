import type { VercelRequest, VercelResponse } from "@vercel/node";
import { matchRoute, notFoundJson } from "./_lib/router.js";

/**
 * نقطة API الشاملة (catch-all) — دالة Serverless واحدة تخدم كل /api/*
 * (خطة Hobby تسمى بـ 12 دالة كحد أقصى).
 */
export default async function main(req: VercelRequest, res: VercelResponse): Promise<void> {
  const method = (req.method || "GET").toUpperCase();
  const pathname = new URL(req.url || "/api", "http://localhost").pathname;

  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
  if (method === "OPTIONS") {
    res.status(204).end();
    return;
  }

  // نقطة canary داخلية (دون أي استيرادات) للتحقق من مسار الدالة
  if (pathname === "/api/ping") {
    res.status(200).json({ pong: true, path: pathname, time: new Date().toISOString() });
    return;
  }

  const matched = matchRoute(method, pathname);
  if (!matched) {
    res.status(404).json(notFoundJson());
    return;
  }

  // دمج معلمات المسار في req.query (مثل سلوك Vercel للملفات الديناميكية)
  req.query = { ...req.query, ...matched.params };

  try {
    const mod = await matched.loader();
    await mod.default(req, res);
    if (!res.writableEnded) res.end();
  } catch (err) {
    console.error("[api] error:", err);
    if (!res.writableEnded) {
      res.status(500).json({ error: { code: "INTERNAL_ERROR", message: "خطأ في الخادم." } });
    }
  }
}
