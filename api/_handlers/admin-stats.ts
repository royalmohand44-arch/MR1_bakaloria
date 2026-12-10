import type { VercelRequest, VercelResponse } from "@vercel/node";
import { handler, ok, fail } from "../_lib/http.js";
import { supabaseAdmin, requireAdmin, audit } from "../_lib/supabaseAdmin.js";

export default handler(async (req: VercelRequest, res: VercelResponse) => {
  const { user } = await requireAdmin(req.headers.authorization);
  const admin = supabaseAdmin();

  const count = async (table: string, query?: (q: any) => void) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let q: any = admin.from(table).select("id", { count: "exact", head: true });
    if (query) query(q);
    const { count: c } = await q;
    return c ?? 0;
  };

  const [students, projects, paymentsPaid, paymentsFailed, paymentsPending] = await Promise.all([
    count("profiles"),
    count("research_projects"),
    count("payments", (q) => void q.eq("status", "paid")),
    count("payments", (q) => void q.eq("status", "failed")),
    count("payments", (q) => void q.eq("status", "pending")),
  ]);

  const { data: sales } = await admin
    .from("payments")
    .select("amount, currency")
    .eq("status", "paid");
  const totalSales = (sales ?? []).reduce((s, p) => s + Number(p.amount), 0);

  const { data: bySubject } = await admin
    .from("research_projects")
    .select("subject_id, subjects(name)");
  const subjectCounts: Record<string, number> = {};
  for (const row of bySubject ?? []) {
    const name = (row.subjects as unknown as { name?: string } | null)?.name ?? "—";
    subjectCounts[name] = (subjectCounts[name] ?? 0) + 1;
  }

  const { count: aiTotal } = await admin.from("ai_usage_logs").select("id", { count: "exact", head: true });
  const { count: aiErrors } = await admin
    .from("ai_usage_logs")
    .select("id", { count: "exact", head: true })
    .eq("status", "error");
  const { data: tokens } = await admin.from("ai_usage_logs").select("input_tokens, output_tokens");
  const totals = (tokens ?? []).reduce(
    (acc, t) => ({
      input: acc.input + (t.input_tokens ?? 0),
      output: acc.output + (t.output_tokens ?? 0),
    }),
    { input: 0, output: 0 },
  );

  await audit(user.id, "view_stats");
  ok(res, {
    students,
    projects,
    payments: { paid: paymentsPaid, failed: paymentsFailed, pending: paymentsPending, totalSales },
    ai: { calls: aiTotal ?? 0, errors: aiErrors ?? 0, inputTokens: totals.input, outputTokens: totals.output },
    topSubjects: Object.entries(subjectCounts)
      .sort((a, b) => b[1] - a[1])
      .map(([name, n]) => ({ name, count: n })),
  });
});
