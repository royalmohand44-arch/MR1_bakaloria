import { useEffect, useState } from "react";
import { api, ApiClientError } from "../../lib/api";
import { formatPrice } from "../../lib/format";
import { Alert, Button, Card, Input, Spinner } from "../../components/ui";

interface SubjectRow {
  id: string;
  slug: string;
  name: string;
  price: number;
  currency: string;
  is_active: boolean;
  projects_count: number;
}

export default function AdminSubjects() {
  const [subjects, setSubjects] = useState<SubjectRow[] | null>(null);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [edits, setEdits] = useState<Record<string, string>>({});

  const load = async () => {
    try {
      const d = await api<{ subjects: SubjectRow[] }>("/api/admin/subjects");
      setSubjects(d.subjects);
      setEdits(Object.fromEntries(d.subjects.map((s) => [s.id, String(s.price)])));
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : "تعذر التحميل.");
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const update = async (s: SubjectRow, patch: { price?: number; is_active?: boolean }) => {
    setBusy(s.id);
    setError("");
    setInfo("");
    try {
      await api("/api/admin/subjects", { method: "PATCH", body: { subject_id: s.id, ...patch } });
      setInfo(`تم تحديث ${s.name}.`);
      await load();
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : "تعذر التحديث.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-6 animate-fadeUp">
      <h1 className="font-display text-2xl font-extrabold">المواد والأسعار</h1>
      {error && <Alert kind="error">{error}</Alert>}
      {info && <Alert kind="success">{info}</Alert>}

      {subjects === null ? (
        <Spinner />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {subjects.map((s) => (
            <Card key={s.id}>
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="font-display text-lg font-extrabold">{s.name}</h2>
                  <p className="text-xs text-muted">({s.slug}) • عدد الأبحاث: {s.projects_count}</p>
                </div>
                {s.is_active ? (
                  <span className="chip bg-green-100 text-green-700">مفعّلة</span>
                ) : (
                  <span className="chip bg-red-100 text-red-700">متوقفة</span>
                )}
              </div>
              <div className="mt-4 flex items-end gap-3">
                <div className="flex-1">
                  <label className="label">السعر ({s.currency})</label>
                  <Input
                    type="number"
                    min={0}
                    value={edits[s.id] ?? String(s.price)}
                    onChange={(e) => setEdits({ ...edits, [s.id]: e.target.value })}
                  />
                </div>
                <Button
                  loading={busy === s.id}
                  onClick={() => void update(s, { price: Number(edits[s.id]) })}
                  disabled={Number(edits[s.id]) === s.price}
                >
                  حفظ السعر
                </Button>
              </div>
              <div className="mt-3 flex items-center justify-between">
                <span className="text-sm text-muted">السعر الحالي: {formatPrice(s.price, s.currency)}</span>
                <Button
                  variant={s.is_active ? "danger" : "primary"}
                  loading={busy === s.id}
                  onClick={() => void update(s, { is_active: !s.is_active })}
                >
                  {s.is_active ? "إيقاف المادة" : "تفعيل المادة"}
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
