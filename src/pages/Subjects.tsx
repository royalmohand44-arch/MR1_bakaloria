import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, ApiClientError } from "../lib/api";
import { formatPrice } from "../lib/format";
import { Alert, Button, Card, Spinner } from "../components/ui";
import { SUBJECT_META, type Subject } from "@shared/types";

export default function Subjects() {
  const nav = useNavigate();
  const [subjects, setSubjects] = useState<Subject[] | null>(null);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState<string | null>(null);

  useEffect(() => {
    api<{ subjects: Subject[] }>("/api/subjects")
      .then((d) => setSubjects(d.subjects))
      .catch((e) => {
        setError(e instanceof ApiClientError ? e.message : "تعذر تحميل المواد.");
        setSubjects([]);
      });
  }, []);

  const start = async (subject: Subject) => {
    setCreating(subject.slug);
    setError("");
    try {
      const { project } = await api<{ project: { id: string } }>("/api/projects", {
        method: "POST",
        body: { subject_slug: subject.slug },
      });
      nav(`/app/questionnaire/${subject.slug}?project=${project.id}`);
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : "تعذر إنشاء المشروع.");
    } finally {
      setCreating(null);
    }
  };

  return (
    <div className="space-y-8 animate-fadeUp">
      <div>
        <h1 className="font-display text-2xl font-extrabold sm:text-3xl">اختر مادة البحث</h1>
        <p className="mt-2 text-muted">
          أربع مواد فقط — كل مادة لها استبيانها الثابت. اختر المادة التي ينتمي إليها مشروعك البحثي.
        </p>
      </div>

      {error && <Alert kind="error">{error}</Alert>}

      {subjects === null ? (
        <Spinner label="جارٍ تحميل المواد..." />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2">
          {subjects.map((s) => {
            const meta = SUBJECT_META[s.slug];
            return (
              <Card key={s.id} className="flex flex-col transition hover:-translate-y-1 hover:shadow-lg">
                <div className="mb-4 flex items-start justify-between">
                  <span className="grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-3xl dark:bg-brand-900/40">
                    {meta.icon}
                  </span>
                  <span className="chip bg-gold-300/40 text-gold-600">{meta.tag}</span>
                </div>
                <h2 className="font-display text-xl font-extrabold">{s.name}</h2>
                <p className="mt-2 flex-1 leading-relaxed text-muted">{s.description}</p>
                <div className="mt-5 flex items-center justify-between border-t border-line pt-4">
                  <div>
                    <p className="text-xs text-muted">سعر البحث</p>
                    <p className="font-display text-lg font-extrabold text-brand-700">
                      {formatPrice(s.price, s.currency)}
                    </p>
                  </div>
                  <Button loading={creating === s.slug} onClick={() => void start(s)} disabled={!s.is_active}>
                    ابدأ الإجابة
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Alert kind="info">
        💡 يمكنك الإجابة عن الاستبيان وحفظه على مراحل، ثم إتمام الدفع عند الاكتمال. لا يُنشأ البحث المدفوع قبل التحقق من الدفع على الخادم.
      </Alert>
    </div>
  );
}
