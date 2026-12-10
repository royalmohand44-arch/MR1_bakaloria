/**
 * خادم API محلي للتطوير — يشغّل نفس معالجات Vercel Functions دون محاكاة وهمية.
 * التشغيل: npm run dev:api (المنفذ 8787) + npm run dev (الواجهة 5173 مع وكيل /api)
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import type { VercelRequest, VercelResponse } from "@vercel/node";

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

const handlers: Record<string, () => Promise<{ default: (req: VercelRequest, res: VercelResponse) => Promise<void> | void }>> = {
  "GET /api/health": () => import("../api/health"),
  "GET /api/subjects": () => import("../api/subjects"),
  "GET /api/questionnaires/:slug": () => import("../api/questionnaires/[slug]"),
  "GET /api/projects": () => import("../api/projects/index"),
  "POST /api/projects": () => import("../api/projects/index"),
  "GET /api/projects/:id": () => import("../api/projects/[id]/index"),
  "PATCH /api/projects/:id": () => import("../api/projects/[id]/index"),
  "DELETE /api/projects/:id": () => import("../api/projects/[id]/index"),
  "PUT /api/projects/:id/answers": () => import("../api/projects/[id]/answers"),
  "POST /api/projects/:id/generate": () => import("../api/projects/[id]/generate"),
  "GET /api/projects/:id/revisions": () => import("../api/projects/[id]/revisions"),
  "POST /api/projects/:id/revisions": () => import("../api/projects/[id]/revisions"),
  "GET /api/projects/:id/export": () => import("../api/projects/[id]/export"),
  "GET /api/payments": () => import("../api/payments/index"),
  "POST /api/payments": () => import("../api/payments/index"),
  "POST /api/payments/webhook": () => import("../api/payments/webhook"),
  "GET /api/payments/:id": () => import("../api/payments/[id]/index"),
  "GET /api/admin/stats": () => import("../api/admin/stats"),
  "GET /api/admin/students": () => import("../api/admin/students"),
  "POST /api/admin/students": () => import("../api/admin/students"),
  "GET /api/admin/subjects": () => import("../api/admin/subjects"),
  "PATCH /api/admin/subjects": () => import("../api/admin/subjects"),
  "GET /api/admin/questionnaires": () => import("../api/admin/questionnaires"),
  "GET /api/admin/payments": () => import("../api/admin/payments"),
  "POST /api/admin/payments": () => import("../api/admin/payments"),
  "GET /api/admin/ai-usage": () => import("../api/admin/ai-usage"),
  "GET /api/admin/settings": () => import("../api/admin/settings"),
  "PUT /api/admin/settings": () => import("../api/admin/settings"),
};

interface Matched {
  loader: () => Promise<{ default: (req: VercelRequest, res: VercelResponse) => Promise<void> | void }>;
  params: Record<string, string>;
}

function match(method: string, pathname: string): Matched | null {
  const exact = handlers[`${method} ${pathname}`];
  if (exact) return { loader: exact, params: {} };
  for (const key of Object.keys(handlers)) {
    const [m, pattern] = key.split(" ");
    if (m !== method) continue;
    const patternParts = pattern.split("/").filter(Boolean);
    const pathParts = pathname.split("/").filter(Boolean);
    if (patternParts.length !== pathParts.length) continue;
    const params: Record<string, string> = {};
    let okMatch = true;
    for (let i = 0; i < patternParts.length; i++) {
      if (patternParts[i].startsWith(":")) params[patternParts[i].slice(1)] = decodeURIComponent(pathParts[i]);
      else if (patternParts[i] !== pathParts[i]) {
        okMatch = false;
        break;
      }
    }
    if (okMatch) return { loader: handlers[key], params };
  }
  return null;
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

    const found = match(method, url.pathname);
    if (!found) {
      nodeRes.writeHead(404, { "Content-Type": "application/json" });
      nodeRes.end(JSON.stringify({ error: { code: "NOT_FOUND", message: "المسار غير موجود." } }));
      return;
    }

    const req = nodeReq as unknown as VercelRequest;
    req.query = Object.fromEntries(url.searchParams.entries()) as Record<string, string>;
    Object.assign(req.query, found.params);
    req.body = parsedBody;
    (req as unknown as { rawBody?: string }).rawBody = rawBody;

    const res = nodeRes as unknown as VercelResponse & { status: (code: number) => VercelResponse };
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
