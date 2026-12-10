import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { api, ApiClientError } from "../lib/api";
import { Alert, Button, Card, Input, Progress, Spinner, Textarea } from "../components/ui";
import type { Answers, Questionnaire as Qn, QuestionnaireQuestion, Subject } from "@shared/types";
import { validateAnswers } from "@shared/validation";

interface QnResponse {
  subject: Subject;
  questionnaire: Qn;
}

const DRAFT_PREFIX = "mr1_draft_";

export default function Questionnaire() {
  const { slug } = useParams();
  const [sp] = useSearchParams();
  const projectId = sp.get("project") || "";
  const nav = useNavigate();

  const [data, setData] = useState<QnResponse | null>(null);
  const [answers, setAnswers] = useState<Answers>({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const timer = useRef<number | null>(null);

  // تحميل الاستبيان + مسودة الإجابات
  useEffect(() => {
    if (!projectId || !slug) return;
    (async () => {
      try {
        const [qn, project] = await Promise.all([
          api<QnResponse>(`/api/questionnaires/${slug}`),
          api<{ project: { answers: Answers; title: string } }>(`/api/projects/${projectId}`),
        ]);
        setData(qn);
        const localDraft = localStorage.getItem(DRAFT_PREFIX + projectId);
        const local = localDraft ? (JSON.parse(localDraft) as Answers) : {};
        setAnswers({ ...project.project.answers, ...local });
      } catch (e) {
        setError(e instanceof ApiClientError ? e.message : "تعذر تحميل الاستبيان.");
      }
    })();
  }, [slug, projectId]);

  const questions = useMemo(() => data?.questionnaire.questions ?? [], [data]);
  const result = useMemo(() => validateAnswers(questions, answers), [questions, answers]);
  const answered = questions.filter((q) => {
    const v = answers[q.code];
    return Array.isArray(v) ? v.length > 0 : String(v ?? "").trim() !== "";
  }).length;

  const save = useCallback(
    async (next: Answers) => {
      if (!projectId) return;
      setSaving(true);
      try {
        await api(`/api/projects/${projectId}/answers`, { method: "PUT", body: { answers: next } });
        setSavedAt(new Date().toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" }));
        setDirty(false);
      } catch (e) {
        setError(e instanceof ApiClientError ? e.message : "تعذر الحفظ.");
      } finally {
        setSaving(false);
      }
    },
    [projectId],
  );

  const onChange = (code: string, value: string | string[]) => {
    const next = { ...answers, [code]: value };
    setAnswers(next);
    setDirty(true);
    // نسخة محلية احتياطية حتى لا تُفقد الإجابات عند تحديث الصفحة
    localStorage.setItem(DRAFT_PREFIX + projectId, JSON.stringify(next));
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void save(next), 1200);
  };

  if (error && !data) {
    return (
      <div className="mx-auto max-w-xl py-16">
        <Alert kind="error">{error}</Alert>
        <div className="mt-4 flex gap-3">
          <Link to="/app/subjects" className="btn-ghost">العودة للمواد</Link>
          <Button onClick={() => window.location.reload()}>إعادة المحاولة</Button>
        </div>
      </div>
    );
  }
  if (!data) return <Spinner label="جارٍ تحميل الاستبيان..." />;

  const canSubmit = result.complete;

  return (
    <div className="mx-auto max-w-3xl space-y-6 animate-fadeUp">
      <div>
        <p className="text-sm font-bold text-brand-700">{data.subject.name}</p>
        <h1 className="mt-1 font-display text-2xl font-extrabold">{data.questionnaire.title}</h1>
        <p className="mt-2 text-sm text-muted">
          الأسئلة ثابتة لجميع طلاب هذه المادة. أجب بأسلوبك الخاص — إجاباتك هي أساس البحث.
          <span className="mx-1 font-bold">يمكنك الحفظ والمراجعة في أي وقت.</span>
        </p>
      </div>

      {error && <Alert kind="error">{error}</Alert>}

      <Card className="space-y-3">
        <Progress value={answered} total={questions.length} />
        <div className="flex items-center justify-between text-xs text-muted">
          <span>
            {saving ? "جارٍ الحفظ..." : savedAt ? `تم الحفظ تلقائيًا ${savedAt}` : dirty ? "تعديلات غير محفوظة" : "كل الإجابات محفوظة"}
          </span>
          <span>
            {answered} / {questions.length} سؤالًا
          </span>
        </div>
      </Card>

      <div className="space-y-5">
        {questions.map((q: QuestionnaireQuestion, i) => (
          <Card key={q.id} id={`q-${q.code}`}>
            <div className="mb-3 flex items-start gap-3">
              <span className="chip bg-brand-100 text-brand-800 dark:bg-brand-900/60 dark:text-brand-200">{i + 1}</span>
              <div className="flex-1">
                <label className="font-display font-extrabold leading-relaxed">
                  {q.question_text}
                  {q.is_required && <span className="mx-1 text-red-500">*</span>}
                </label>
                {q.help_text && <p className="mt-1 text-xs leading-relaxed text-muted">{q.help_text}</p>}
              </div>
            </div>
            <QuestionField
              question={q}
              value={answers[q.code]}
              onChange={(v) => onChange(q.code, v)}
            />
          </Card>
        ))}
      </div>

      {/* مراجعة نهائية */}
      <Card className="space-y-4">
        <h2 className="font-display text-lg font-extrabold">مراجعة نهائية قبل المتابعة</h2>
        {!canSubmit && (
          <Alert kind="warn">
            الاستبيان غير مكتمل — الأسئلة الإلزامية التالية تحتاج إجابة:{" "}
            <span className="font-bold">
              {result.missing
                .map((code) => questions.find((q) => q.code === code)?.question_text ?? code)
                .join(" • ")}
            </span>
          </Alert>
        )}
        {canSubmit && <Alert kind="success">✅ أكملت جميع الأسئلة الإلزامية. يمكنك المتابعة لإتمام الدفع.</Alert>}
        <div className="flex flex-wrap gap-3">
          <Button
            disabled={!canSubmit}
            onClick={async () => {
              await save(answers);
              localStorage.removeItem(DRAFT_PREFIX + projectId);
              nav(`/app/projects/${projectId}`);
            }}
          >
            متابعة إلى الدفع والمراجعة ←
          </Button>
          <Button variant="ghost" onClick={() => void save(answers)}>
            حفظ الآن
          </Button>
          <Link to="/app/subjects" className="btn-ghost">العودة للمواد</Link>
        </div>
        <p className="text-xs text-muted">
          بعد المتابعة يمكنك مراجعة الإجابات وإتمام الدفع — ولا يُنشأ البحث إلا بعد نجاح الدفع والتحقق منه على الخادم.
        </p>
      </Card>
    </div>
  );
}

function QuestionField({
  question,
  value,
  onChange,
}: {
  question: QuestionnaireQuestion;
  value: string | string[] | undefined;
  onChange: (v: string | string[]) => void;
}) {
  const val = value ?? (question.field_type === "checkbox" ? [] : "");

  if (question.field_type === "textarea") {
    return (
      <Textarea
        value={val as string}
        onChange={(e) => onChange(e.target.value)}
        placeholder="اكتب إجابتك هنا... يمكنك الكتابة في أكثر من سطر."
        rows={4}
      />
    );
  }
  if (question.field_type === "select" || question.field_type === "radio") {
    return (
      <div className="flex flex-wrap gap-2">
        {(question.options ?? []).map((opt) => (
          <button
            key={opt}
            type="button"
            onClick={() => onChange(opt)}
            className={`rounded-xl border px-4 py-2 text-sm font-bold transition ${
              val === opt
                ? "border-brand-600 bg-brand-50 text-brand-800 dark:bg-brand-900/50 dark:text-brand-200"
                : "border-line hover:border-brand-400"
            }`}
          >
            {opt}
          </button>
        ))}
      </div>
    );
  }
  if (question.field_type === "checkbox") {
    const arr = Array.isArray(val) ? val : [];
    return (
      <div className="flex flex-wrap gap-2">
        {(question.options ?? []).map((opt) => {
          const active = arr.includes(opt);
          return (
            <button
              key={opt}
              type="button"
              onClick={() => onChange(active ? arr.filter((x) => x !== opt) : [...arr, opt])}
              className={`rounded-xl border px-4 py-2 text-sm font-bold transition ${
                active
                  ? "border-brand-600 bg-brand-50 text-brand-800 dark:bg-brand-900/50 dark:text-brand-200"
                  : "border-line hover:border-brand-400"
              }`}
            >
              {active ? "✓ " : ""}
              {opt}
            </button>
          );
        })}
      </div>
    );
  }
  return (
    <Input
      value={val as string}
      onChange={(e) => onChange(e.target.value)}
      placeholder="إجابتك المختصرة..."
    />
  );
}
