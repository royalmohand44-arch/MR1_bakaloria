import { useCallback, useEffect, useState } from "react";
import { api, ApiClientError } from "../../lib/api";
import type { ActivationCode, CodeKind } from "@shared/types";
import { Alert, Button, Card, Input, Select, Spinner } from "../../components/ui";
import { formatDateTime } from "../../lib/format";

interface GenerateForm {
  kind: CodeKind;
  subject_id: string;
  count: string;
  note: string;
}

export default function AdminCodes() {
  const [codes, setCodes] = useState<ActivationCode[] | null>(null);
  const [subjects, setSubjects] = useState<Array<{ id: string; name: string }>>([]);
  const [filter, setFilter] = useState({ status: "", kind: "" });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState<GenerateForm>({ kind: "project", subject_id: "", count: "10", note: "" });
  const [generating, setGenerating] = useState(false);
  const [freshCodes, setFreshCodes] = useState<Array<{ code: string; kind: string; subject_id: string | null }>>([]);
  const [copied, setCopied] = useState("");

  const load = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (filter.status) qs.set("status", filter.status);
      if (filter.kind) qs.set("kind", filter.kind);
      const d = await api<{ codes: ActivationCode[] }>(`/api/admin/codes?${qs.toString()}`);
      setCodes(d.codes);
      setError("");
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : "تعذر تحميل الأكواد.");
    }
  }, [filter.status, filter.kind]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    api<{ subjects: Array<{ id: string; name: string }> }>("/api/subjects")
      .then((d) => setSubjects(d.subjects))
      .catch(() => setSubjects([]));
  }, []);

  const generate = async () => {
    setError("");
    setNotice("");
    setGenerating(true);
    try {
      const count = Math.max(1, Math.min(50, Number(form.count) || 1));
      const d = await api<{ codes: Array<{ code: string; kind: string; subject_id: string | null }> }>(
        "/api/admin/codes",
        {
          method: "POST",
          body: {
            kind: form.kind,
            subject_id: form.kind === "project" && form.subject_id ? form.subject_id : null,
            count,
            note: form.note || undefined,
          },
        },
      );
      setFreshCodes(d.codes);
      setNotice(`تم توليد ${d.codes.length} كود بنجاح.`);
      await load();
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : "تعذر توليد الأكواد.");
    } finally {
      setGenerating(false);
    }
  };

  const toggle = async (id: string, isActive: boolean) => {
    setError("");
    try {
      await api(`/api/admin/codes/${id}/toggle`, { method: "POST", body: { is_active: isActive } });
      await load();
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : "تعذر التعديل.");
    }
  };

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
      setTimeout(() => setCopied(""), 1500);
    } catch {
      setNotice("انسخ الأكواد يدويًا من الجدول.");
    }
  };

  const subjectName = (id: string | null | undefined) =>
    id ? (subjects.find((s) => s.id === id)?.name ?? "—") : "—";

  return (
    <div className="space-y-6 animate-fadeUp">
      <h1 className="font-display text-2xl font-extrabold">أكواد التفعيل</h1>

      {error && <Alert kind="error">{error}</Alert>}
      {notice && <Alert kind="success">{notice}</Alert>}

      {/* توليد أكواد جديدة */}
      <Card className="space-y-4">
        <h2 className="font-display text-lg font-extrabold">➕ توليد أكواد جديدة</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="label">نوع الكود</label>
            <Select value={form.kind} onChange={(e) => setForm((f) => ({ ...f, kind: e.target.value as CodeKind }))}>
              <option value="project">كود مشروع واحد</option>
              <option value="package">كود باكدج (المواد الأربعة)</option>
            </Select>
          </div>
          {form.kind === "project" && (
            <div>
              <label className="label">المادة (اختياري)</label>
              <Select value={form.subject_id} onChange={(e) => setForm((f) => ({ ...f, subject_id: e.target.value }))}>
                <option value="">أي مادة</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </Select>
            </div>
          )}
          <Input
            label="العدد (1–50)"
            type="number"
            min={1}
            max={50}
            value={form.count}
            onChange={(e) => setForm((f) => ({ ...f, count: e.target.value }))}
          />
          <Input
            label="ملاحظة (اختياري)"
            value={form.note}
            onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))}
            placeholder="مثال: طلب واتساب بتاريخ..."
          />
        </div>
        <Button loading={generating} onClick={() => void generate()}>توليد الأكواد</Button>

        {freshCodes.length > 0 && (
          <div className="rounded-2xl border border-gold-300 bg-gold-300/10 p-4">
            <div className="flex items-center justify-between">
              <p className="font-display font-extrabold">الأكواد الجديدة — انسخها الآن</p>
              <Button variant="ghost" onClick={() => void copy(freshCodes.map((c) => c.code).join("\n"))}>
                {copied ? "تم النسخ ✓" : "نسخ الكل"}
              </Button>
            </div>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {freshCodes.map((c) => (
                <li key={c.code} className="flex items-center justify-between rounded-xl border border-line bg-panel px-3 py-2">
                  <code dir="ltr" className="font-bold">{c.code}</code>
                  <button className="text-xs text-brand-700 hover:underline" onClick={() => void copy(c.code)}>
                    {copied === c.code ? "✓" : "نسخ"}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Card>

      {/* قائمة الأكواد */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-lg font-extrabold">كل الأكواد</h2>
        <div className="flex gap-2">
          <Select value={filter.status} onChange={(e) => setFilter((f) => ({ ...f, status: e.target.value }))}>
            <option value="">كل الحالات</option>
            <option value="active">نشطة</option>
            <option value="used">مُستخدمة</option>
            <option value="disabled">معطّلة</option>
          </Select>
          <Select value={filter.kind} onChange={(e) => setFilter((f) => ({ ...f, kind: e.target.value }))}>
            <option value="">كل الأنواع</option>
            <option value="project">مشروع واحد</option>
            <option value="package">باكدج</option>
          </Select>
        </div>
      </div>

      {codes === null ? (
        <Spinner />
      ) : codes.length === 0 ? (
        <p className="muted">لا توجد أكواد بعد — ولّد أول دفعة من الأعلى.</p>
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full">
            <thead className="bg-brand-700">
              <tr>
                <th className="table-th">الكود</th>
                <th className="table-th">النوع</th>
                <th className="table-th">المادة</th>
                <th className="table-th">الحالة</th>
                <th className="table-th">استُخدم بواسطة</th>
                <th className="table-th">تاريخ التوليد</th>
                <th className="table-th">إجراء</th>
              </tr>
            </thead>
            <tbody>
              {codes.map((c) => (
                <tr key={c.id} className="border-t border-line">
                  <td className="table-td">
                    <code dir="ltr" className="font-bold">{c.code}</code>{" "}
                    <button className="text-xs text-brand-700 hover:underline" onClick={() => void copy(c.code)}>
                      {copied === c.code ? "✓" : "نسخ"}
                    </button>
                  </td>
                  <td className="table-td">{c.kind === "package" ? "باكدج الأربعة" : "مشروع واحد"}</td>
                  <td className="table-td">{c.kind === "package" ? "الكل" : subjectName(c.subject_id)}</td>
                  <td className="table-td">
                    {!c.is_active ? (
                      <span className="chip bg-red-100 text-red-700">معطّل</span>
                    ) : c.redeemed_by ? (
                      <span className="chip bg-line text-muted">مُستخدم</span>
                    ) : (
                      <span className="chip bg-brand-100 text-brand-800">نشط</span>
                    )}
                  </td>
                  <td className="table-td" dir="ltr">{c.redeemed_by_email ?? "—"}</td>
                  <td className="table-td">{formatDateTime(c.created_at)}</td>
                  <td className="table-td">
                    {c.redeemed_by ? (
                      "—"
                    ) : (
                      <button
                        className="text-xs font-bold text-red-600 hover:underline"
                        onClick={() => void toggle(c.id, !c.is_active)}
                      >
                        {c.is_active ? "تعطيل" : "تفعيل"}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <p className="text-xs leading-relaxed text-muted">
        الأكواد غير قابلة للتخمين وتُسجَّل كل عملية توليد/تعطيل في سجل الإدارة.
        لا يُفعَّل أي بحث إلا بكود صالح — التحقق يتم على الخادم.
      </p>
    </div>
  );
}
