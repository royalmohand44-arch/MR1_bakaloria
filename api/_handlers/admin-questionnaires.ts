import type { VercelRequest, VercelResponse } from "@vercel/node";
import { handler, ok, fail } from "../_lib/http.js";
import { supabaseAdmin, requireAdmin } from "../_lib/supabaseAdmin.js";

/**
 * عرض الاستبيانات المعتمدة وأسئلها (الأسئلة ثابتة — لا تُولَّد بالذكاء الاصطناعي).
 * التحديث يتم بإصدار جديد من الاستبيان عبر migrations/SQL (version + is_active).
 */
export default handler(async (req: VercelRequest, res: VercelResponse) => {
  await requireAdmin(req.headers.authorization);
  const admin = supabaseAdmin();

  const { data: questionnaires, error } = await admin
    .from("questionnaires")
    .select("id, title, version, is_active, created_at, subjects(slug, name), questionnaire_questions(id, code, question_text, help_text, field_type, options, is_required, display_order)")
    .order("created_at", { ascending: false });
  if (error) return fail(res, 500, "DB_ERROR", "تعذر قراءة الاستبيانات.");

  const rows = (questionnaires ?? []).map((q) => ({
    ...q,
    questionnaire_questions: (q.questionnaire_questions as unknown[] | undefined)
      ? [...(q.questionnaire_questions as Array<{ display_order: number }>)].sort(
          (a, b) => a.display_order - b.display_order,
        )
      : [],
  }));
  ok(res, { questionnaires: rows });
});
