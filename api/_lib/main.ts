import type { VercelRequest, VercelResponse } from "@vercel/node";
import { matchRoute, notFoundJson } from "./router.js";

/**
 * منطق نقطة API الشامل — تستخدمه ملفات الدوال الرفيعة في api/ لكل عمق مسار:
 * - api/[...route].ts (عمق 1)
 * - api/[a]/[b].ts (عمق 2) — مثل /api/admin/stats
 * - api/[a]/[b]/[c].ts (عمق 3) — مثل /api/projects/:id/answers
 * - api/[a]/[b]/[c]/[d].ts (عمق 4) — مثل /api/admin/codes/:id/toggle
 * (خطة Hobby: 12 دالة كحد أقصى — لذلك دالة واحدة للمنطق + شيمات رفيعة)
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

  // Canary داخلي للتحقق من مسار الدالة (دون أي استيرادات)
  if (pathname === "/api/ping") {
    res.status(200).json({ pong: true, path: pathname, time: new Date().toISOString() });
    return;
  }
  // Canary لمسار بعمقين — يثبت وصول المسارات المتعددة الأجزاء للدالة
  if (pathname === "/api/diag/ping2") {
    res.status(200).json({ pong: true, depth: 2, path: pathname, time: new Date().toISOString() });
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
