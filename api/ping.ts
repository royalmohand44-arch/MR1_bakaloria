import type { VercelRequest, VercelResponse } from "@vercel/node";

/** نقطة اختبار ثابتة مستقلة تمامًا (بدون أي استيرادات وقت التشغيل) */
export default function ping(_req: VercelRequest, res: VercelResponse): void {
  res.status(200).json({ pong: true, where: "static-api-ping", time: new Date().toISOString() });
}
