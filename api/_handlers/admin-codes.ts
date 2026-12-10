import type { VercelRequest, VercelResponse } from "@vercel/node";
import { handler, ok, methodGuard, rateLimit, fail, getClientIp, ApiError } from "../_lib/http.js";
import { supabaseAdmin, requireAdmin, audit } from "../_lib/supabaseAdmin.js";
import { generateCode } from "../_lib/codes.js";
import { codeGenerateSchema } from "../../shared/validation.js";

/** إدارة الأكواد: عرض + توليد (للإدارة فقط) */
export default handler(async (req: VercelRequest, res: VercelResponse) => {
  if (!methodGuard(req, res, ["GET", "POST"])) return;
  const rl = rateLimit(`admin-codes:${getClientIp(req)}`, 30, 60_000);
  if (!rl.allowed) return fail(res, 429, "RATE_LIMITED", "طلبات كثيرة جدًا.", { retryAfterSec: rl.retryAfterSec });

  const { user, profile } = await requireAdmin(req.headers.authorization);
  const admin = supabaseAdmin();

  if (req.method === "GET") {
    const kind = String(req.query.kind || "");
    const status = String(req.query.status || "");
    const limit = Math.min(Number(req.query.limit) || 100, 200);
    const offset = Math.max(Number(req.query.offset) || 0, 0);

    let q = admin
      .from("activation_codes")
      .select("id, code, kind, subject_id, is_active, redeemed_by, redeemed_at, note, created_at, created_by")
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);
    if (kind === "project" || kind === "package") q = q.eq("kind", kind);
    if (status === "active") q = q.eq("is_active", true).is("redeemed_by", null);
    if (status === "used") q = q.not("redeemed_by", "is", null);
    if (status === "disabled") q = q.eq("is_active", false);

    const { data: codes, error } = await q;
    if (error) return fail(res, 500, "DB_ERROR", "تعذر قراءة الأكواد.");

    const rows = codes ?? [];
    const userIds = [...new Set(rows.flatMap((c) => [c.redeemed_by, c.created_by]).filter(Boolean))] as string[];
    const { data: profiles } = userIds.length
      ? await admin.from("profiles").select("id, email, full_name").in("id", userIds)
      : { data: [] as Array<{ id: string; email: string; full_name: string }> };
    const pmap = new Map((profiles ?? []).map((p) => [p.id, p]));

    const subjectIds = [...new Set(rows.map((c) => c.subject_id).filter(Boolean))] as string[];
    const { data: subjects } = subjectIds.length
      ? await admin.from("subjects").select("id, name").in("id", subjectIds)
      : { data: [] as Array<{ id: string; name: string }> };
    const smap = new Map((subjects ?? []).map((s) => [s.id, s]));

    ok(res, {
      codes: rows.map((c) => ({
        ...c,
        subject_name: c.subject_id ? (smap.get(c.subject_id)?.name ?? null) : null,
        redeemed_by_email: c.redeemed_by ? (pmap.get(c.redeemed_by)?.email ?? null) : null,
        created_by_email: c.created_by ? (pmap.get(c.created_by)?.email ?? null) : null,
      })),
    });
    return;
  }

  // POST: توليد أكواد جديدة
  const parsed = codeGenerateSchema.safeParse(req.body ?? {});
  if (!parsed.success) throw new ApiError(422, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "بيانات غير صالحة.");
  const { kind, subject_id, note } = parsed.data;
  const count = parsed.data.count ?? 10;

  if (kind === "project" && subject_id) {
    const { data: subj } = await admin.from("subjects").select("id").eq("id", subject_id).maybeSingle();
    if (!subj) throw new ApiError(422, "SUBJECT_NOT_FOUND", "المادة غير موجودة.");
  }

  const inserted: Array<{ code: string; kind: string; subject_id: string | null }> = [];
  for (let i = 0; i < count; i++) {
    let done = false;
    for (let attempt = 0; attempt < 3 && !done; attempt++) {
      const code = generateCode();
      const { data, error } = await admin
        .from("activation_codes")
        .insert({
          code,
          kind,
          subject_id: kind === "project" ? (subject_id ?? null) : null,
          note: note ?? "",
          created_by: profile.id,
        })
        .select("code, kind, subject_id")
        .single();
      if (!error && data) {
        inserted.push(data);
        done = true;
      }
    }
    if (!done) throw new ApiError(500, "DB_ERROR", "تعذر توليد الأكواد.");
  }

  await audit(profile.id, "codes.generate", { kind, subject_id: subject_id ?? null, count: inserted.length });
  ok(res, { codes: inserted });
});
