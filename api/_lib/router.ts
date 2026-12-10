/**
 * راوتر موحّد لمسارات API — يُستخدم من:
 * - api/[[...route]].ts (دالة Vercel الشاملة — Hobby plan: دالة واحدة لكل API)
 * - server/dev-api.ts (التطوير المحلي)
 */
import type { VercelRequest, VercelResponse } from "@vercel/node";

export type HandlerFn = (req: VercelRequest, res: VercelResponse) => Promise<void> | void;
type Loader = () => Promise<{ default: HandlerFn }>;

const routes: Record<string, Loader> = {
  "GET /api/ping": () => import("../ping.js"),
  "GET /api/health": () => import("../_handlers/health.js"),
  "GET /api/subjects": () => import("../_handlers/subjects.js"),
  "GET /api/questionnaires/:slug": () => import("../_handlers/questionnaire.js"),
  "GET /api/projects": () => import("../_handlers/projects-index.js"),
  "POST /api/projects": () => import("../_handlers/projects-index.js"),
  "GET /api/projects/:id": () => import("../_handlers/project.js"),
  "PATCH /api/projects/:id": () => import("../_handlers/project.js"),
  "DELETE /api/projects/:id": () => import("../_handlers/project.js"),
  "PUT /api/projects/:id/answers": () => import("../_handlers/project-answers.js"),
  "POST /api/projects/:id/generate": () => import("../_handlers/project-generate.js"),
  "POST /api/projects/:id/activate": () => import("../_handlers/project-activate.js"),
  "GET /api/codes/credits": () => import("../_handlers/codes-credits.js"),
  "POST /api/codes/redeem": () => import("../_handlers/codes-redeem.js"),
  "GET /api/projects/:id/revisions": () => import("../_handlers/project-revisions.js"),
  "POST /api/projects/:id/revisions": () => import("../_handlers/project-revisions.js"),
  "GET /api/projects/:id/export": () => import("../_handlers/project-export.js"),
  "GET /api/payments": () => import("../_handlers/payments-index.js"),
  "POST /api/payments": () => import("../_handlers/payments-index.js"),
  "POST /api/payments/webhook": () => import("../_handlers/payments-webhook.js"),
  "GET /api/payments/:id": () => import("../_handlers/payment.js"),
  "GET /api/admin/stats": () => import("../_handlers/admin-stats.js"),
  "GET /api/admin/students": () => import("../_handlers/admin-students.js"),
  "POST /api/admin/students": () => import("../_handlers/admin-students.js"),
  "GET /api/admin/subjects": () => import("../_handlers/admin-subjects.js"),
  "PATCH /api/admin/subjects": () => import("../_handlers/admin-subjects.js"),
  "GET /api/admin/questionnaires": () => import("../_handlers/admin-questionnaires.js"),
  "GET /api/admin/payments": () => import("../_handlers/admin-payments.js"),
  "POST /api/admin/payments": () => import("../_handlers/admin-payments.js"),
  "GET /api/admin/codes": () => import("../_handlers/admin-codes.js"),
  "POST /api/admin/codes": () => import("../_handlers/admin-codes.js"),
  "POST /api/admin/codes/:id/toggle": () => import("../_handlers/admin-codes-toggle.js"),
  "GET /api/admin/ai-usage": () => import("../_handlers/admin-ai-usage.js"),
  "GET /api/admin/settings": () => import("../_handlers/admin-settings.js"),
  "PUT /api/admin/settings": () => import("../_handlers/admin-settings.js"),
};

export interface MatchedRoute {
  loader: Loader;
  params: Record<string, string>;
}

export function matchRoute(method: string, pathname: string): MatchedRoute | null {
  const exact = routes[`${method} ${pathname}`];
  if (exact) return { loader: exact, params: {} };
  for (const key of Object.keys(routes)) {
    const [m, pattern] = key.split(" ");
    if (m !== method) continue;
    const patternParts = pattern.split("/").filter(Boolean);
    const pathParts = pathname.split("/").filter(Boolean);
    if (patternParts.length !== pathParts.length) continue;
    const params: Record<string, string> = {};
    let ok = true;
    for (let i = 0; i < patternParts.length; i++) {
      if (patternParts[i].startsWith(":")) params[patternParts[i].slice(1)] = decodeURIComponent(pathParts[i]);
      else if (patternParts[i] !== pathParts[i]) {
        ok = false;
        break;
      }
    }
    if (ok) return { loader: routes[key], params };
  }
  return null;
}

export function notFoundJson(): { error: { code: string; message: string } } {
  return { error: { code: "NOT_FOUND", message: "المسار غير موجود." } };
}
