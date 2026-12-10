import type { VercelRequest, VercelResponse } from "@vercel/node";
import { handler, ok, methodGuard, rateLimit, fail, getClientIp } from "../_lib/http.js";
import { supabaseAdmin, requireUser } from "../_lib/supabaseAdmin.js";

/** رصيد التفعيل لدى الطالب */
export default handler(async (req: VercelRequest, res: VercelResponse) => {
  if (!methodGuard(req, res, ["GET"])) return;
  const rl = rateLimit(`codes-credits:${getClientIp(req)}`, 30, 60_000);
  if (!rl.allowed) return fail(res, 429, "RATE_LIMITED", "طلبات كثيرة جدًا.", { retryAfterSec: rl.retryAfterSec });

  const user = await requireUser(req.headers.authorization);
  const admin = supabaseAdmin();

  const { data: credits } = await admin
    .from("code_credits")
    .select("id, subject_id, consumed_at, created_at, code_id")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(100);

  const rows = credits ?? [];
  const subjectIds = [...new Set(rows.map((c) => c.subject_id).filter(Boolean))] as string[];
  const { data: subjects } = subjectIds.length
    ? await admin.from("subjects").select("id, name, slug").in("id", subjectIds)
    : { data: [] as Array<{ id: string; name: string; slug: string }> };
  const nameMap = new Map((subjects ?? []).map((s) => [s.id, s]));

  const remaining = rows.filter((c) => !c.consumed_at);
  ok(res, {
    remaining: remaining.length,
    credits: rows.map((c) => ({
      id: c.id,
      subject_id: c.subject_id,
      subject_name: c.subject_id ? (nameMap.get(c.subject_id)?.name ?? null) : "أي مادة",
      consumed_at: c.consumed_at,
      created_at: c.created_at,
    })),
  });
});
