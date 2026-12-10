/**
 * راوتر موحّد لمسارات API — يُستخدم من:
 * - api/[[...route]].ts (دالة Vercel الشاملة — Hobby plan: دالة واحدة لكل API)
 * - server/dev-api.ts (التطوير المحلي)
 */
import type { VercelRequest, VercelResponse } from "@vercel/node";

export type HandlerFn = (req: VercelRequest, res: VercelResponse) => Promise<void> | void;
type Loader = () => Promise<{ default: HandlerFn }>;

const routes: Record<string, Loader> = {
  "GET /api/ping": () => import("../ping"),
  "GET /api/health": () => import("../_handlers/health"),
  "GET /api/subjects": () => import("../_handlers/subjects"),
  "GET /api/questionnaires/:slug": () => import("../_handlers/questionnaire"),
  "GET /api/projects": () => import("../_handlers/projects-index"),
  "POST /api/projects": () => import("../_handlers/projects-index"),
  "GET /api/projects/:id": () => import("../_handlers/project"),
  "PATCH /api/projects/:id": () => import("../_handlers/project"),
  "DELETE /api/projects/:id": () => import("../_handlers/project"),
  "PUT /api/projects/:id/answers": () => import("../_handlers/project-answers"),
  "POST /api/projects/:id/generate": () => import("../_handlers/project-generate"),
  "GET /api/projects/:id/revisions": () => import("../_handlers/project-revisions"),
  "POST /api/projects/:id/revisions": () => import("../_handlers/project-revisions"),
  "GET /api/projects/:id/export": () => import("../_handlers/project-export"),
  "GET /api/payments": () => import("../_handlers/payments-index"),
  "POST /api/payments": () => import("../_handlers/payments-index"),
  "POST /api/payments/webhook": () => import("../_handlers/payments-webhook"),
  "GET /api/payments/:id": () => import("../_handlers/payment"),
  "GET /api/admin/stats": () => import("../_handlers/admin-stats"),
  "GET /api/admin/students": () => import("../_handlers/admin-students"),
  "POST /api/admin/students": () => import("../_handlers/admin-students"),
  "GET /api/admin/subjects": () => import("../_handlers/admin-subjects"),
  "PATCH /api/admin/subjects": () => import("../_handlers/admin-subjects"),
  "GET /api/admin/questionnaires": () => import("../_handlers/admin-questionnaires"),
  "GET /api/admin/payments": () => import("../_handlers/admin-payments"),
  "POST /api/admin/payments": () => import("../_handlers/admin-payments"),
  "GET /api/admin/ai-usage": () => import("../_handlers/admin-ai-usage"),
  "GET /api/admin/settings": () => import("../_handlers/admin-settings"),
  "PUT /api/admin/settings": () => import("../_handlers/admin-settings"),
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
