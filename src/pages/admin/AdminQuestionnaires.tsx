import { useEffect, useState } from "react";
import { api, ApiClientError } from "../../lib/api";
import { Alert, Card, Spinner } from "../../components/ui";

interface QuestionRow {
  id: string;
  code: string;
  question_text: string;
  help_text: string | null;
  field_type: string;
  is_required: boolean;
  display_order: number;
}
interface QnRow {
  id: string;
  title: string;
  version: number;
  is_active: boolean;
  subjects: { slug: string; name: string } | null;
  questionnaire_questions: QuestionRow[];
}

export default function AdminQuestionnaires() {
  const [rows, setRows] = useState<QnRow[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ questionnaires: QnRow[] }>("/api/admin/questionnaires")
      .then((d) => setRows(d.questionnaires))
      .catch((e) => setError(e instanceof ApiClientError ? e.message : "تعذر التحميل."));
  }, []);

  if (error) return <Alert kind="error">{error}</Alert>;
  if (!rows) return <Spinner label="جارٍ تحميل الاستبيانات..." />;

  return (
    <div className="space-y-6 animate-fadeUp">
      <div>
        <h1 className="font-display text-2xl font-extrabold">الاستبيانات المعتمدة</h1>
        <p className="mt-2 text-muted">
          الأسئلة ثابتة ومحددة مسبقًا — لا تُولَّد بالذكاء الاصطناعي. التحديث يتم بإصدار جديد (version)
          عبر ملفات SQL مع إبقاء الإصدار القديم للمشاريع القائمة.
        </p>
      </div>

      {rows.map((qn) => (
        <Card key={qn.id}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-extrabold">{qn.title}</h2>
              <p className="text-xs text-muted">
                {qn.subjects?.name} • الإصدار {qn.version} • {qn.questionnaire_questions.length} سؤالًا
              </p>
            </div>
            {qn.is_active ? (
              <span className="chip bg-green-100 text-green-700">نشط</span>
            ) : (
              <span className="chip bg-line text-muted">أرشيفي</span>
            )}
          </div>
          <ol className="space-y-2">
            {qn.questionnaire_questions.map((q) => (
              <li key={q.id} className="flex items-start gap-3 rounded-xl border border-line p-3">
                <span className="chip bg-brand-100 text-brand-800 dark:bg-brand-900/60 dark:text-brand-200">
                  {q.display_order}
                </span>
                <div className="flex-1">
                  <p className="text-sm font-bold">
                    {q.question_text}
                    {q.is_required && <span className="mx-1 text-red-500">*</span>}
                  </p>
                  {q.help_text && <p className="mt-1 text-xs text-muted">{q.help_text}</p>}
                  <p className="mt-1 text-[11px] text-muted">
                    <code dir="ltr">{q.code}</code> • {q.field_type}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </Card>
      ))}
    </div>
  );
}
