/**
 * خادم API محلي للتطوير — يشغّل نفس معالجات Vercel Functions دون محاكاة وهمية.
 * التشغيل: npm run dev:api (المنفذ 8787) + npm run dev (الواجهة 5173 مع وكيل /api)
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { matchRoute, notFoundJson } from "../api/_lib/router.js";

// تحميل .env محليًا (tsx لا يحمّله تلقائيًا) — لا يُستخدم في الإنتاج (Vercel يدير البيئة)
const envPath = path.resolve(process.cwd(), ".env");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) {
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  }
}

const server = http.createServer((nodeReq, nodeRes) => {
  void (async () => {
    const url = new URL(nodeReq.url || "/", "http://localhost");
    const method = (nodeReq.method || "GET").toUpperCase();

    // CORS للتطوير المحلي
    nodeRes.setHeader("Access-Control-Allow-Origin", "*");
    nodeRes.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
    nodeRes.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
    if (method === "OPTIONS") {
      nodeRes.writeHead(204);
      nodeRes.end();
      return;
    }

    const chunks: Buffer[] = [];
    for await (const chunk of nodeReq) chunks.push(chunk as Buffer);
    const rawBody = Buffer.concat(chunks).toString("utf8");
    let parsedBody: unknown = undefined;
    if (rawBody) {
      try {
        parsedBody = JSON.parse(rawBody);
      } catch {
        parsedBody = rawBody;
      }
    }

    const found = matchRoute(method, url.pathname);
    if (!found) {
      nodeRes.writeHead(404, { "Content-Type": "application/json" });
      nodeRes.end(JSON.stringify(notFoundJson()));
      return;
    }

    const req = nodeReq as unknown as VercelRequest;
    req.query = { ...Object.fromEntries(url.searchParams.entries()), ...found.params } as Record<string, string>;
    req.body = parsedBody;
    (req as unknown as { rawBody?: string }).rawBody = rawBody;

    const res = nodeRes as unknown as VercelResponse;
    (res as unknown as { status: (code: number) => unknown }).status = (code: number) => {
      nodeRes.statusCode = code;
      return res;
    };
    (res as unknown as { json: (data: unknown) => void }).json = (data: unknown) => {
      if (!nodeRes.headersSent) nodeRes.setHeader("Content-Type", "application/json");
      nodeRes.end(JSON.stringify(data));
    };
    (res as unknown as { send: (data: unknown) => void }).send = (data: unknown) => {
      if (typeof data === "string" || Buffer.isBuffer(data)) nodeRes.end(data);
      else nodeRes.end(JSON.stringify(data));
    };

    try {
      const mod = await found.loader();
      await mod.default(req, res);
      if (!nodeRes.writableEnded) nodeRes.end();
    } catch (err) {
      console.error("[dev-api] error:", err);
      if (!nodeRes.writableEnded) {
        nodeRes.statusCode = 500;
        nodeRes.setHeader("Content-Type", "application/json");
        nodeRes.end(JSON.stringify({ error: { code: "INTERNAL_ERROR", message: "خطأ في الخادم." } }));
      }
    }
  })();
});

const PORT = Number(process.env.PORT || 8787);
server.listen(PORT, "0.0.0.0", () => {
  console.log(`✅ MR1 dev API on http://0.0.0.0:${PORT}`);
});
