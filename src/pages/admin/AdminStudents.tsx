import { useEffect, useState } from "react";
import { api, ApiClientError } from "../../lib/api";
import { formatDate } from "../../lib/format";
import { Alert, Button, Card, Input, Modal, Spinner } from "../../components/ui";

interface StudentRow {
  id: string;
  full_name: string;
  email: string;
  role: string;
  is_suspended: boolean;
  created_at: string;
  projects_count: number;
}

export default function AdminStudents() {
  const [students, setStudents] = useState<StudentRow[] | null>(null);
  const [q, setQ] = useState("");
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<StudentRow | null>(null);
  const [busy, setBusy] = useState(false);

  const load = async (search = "") => {
    try {
      const d = await api<{ students: StudentRow[] }>(`/api/admin/students${search ? `?q=${encodeURIComponent(search)}` : ""}`);
      setStudents(d.students);
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : "تعذر التحميل.");
      setStudents([]);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const toggleSuspend = async (student: StudentRow) => {
    setBusy(true);
    setError("");
    try {
      await api("/api/admin/students", {
        method: "POST",
        body: { action: student.is_suspended ? "reactivate" : "suspend", student_id: student.id },
      });
      setSelected(null);
      await load(q);
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : "تعذر التنفيذ.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 animate-fadeUp">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-extrabold">إدارة الطلاب</h1>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void load(q);
          }}
          className="flex gap-2"
        >
          <Input placeholder="بحث بالاسم أو البريد..." value={q} onChange={(e) => setQ(e.target.value)} />
          <Button type="submit" variant="ghost">بحث</Button>
        </form>
      </div>

      {error && <Alert kind="error">{error}</Alert>}

      {students === null ? (
        <Spinner />
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full">
            <thead className="bg-brand-700">
              <tr>
                <th className="table-th">الاسم</th>
                <th className="table-th">البريد</th>
                <th className="table-th">الأبحاث</th>
                <th className="table-th">الحالة</th>
                <th className="table-th">التسجيل</th>
                <th className="table-th">إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {students.map((s) => (
                <tr key={s.id} className="border-t border-line">
                  <td className="table-td font-bold">{s.full_name || "—"}</td>
                  <td className="table-td" dir="ltr">{s.email}</td>
                  <td className="table-td">{s.projects_count}</td>
                  <td className="table-td">
                    {s.is_suspended ? (
                      <span className="chip bg-red-100 text-red-700">موقوف</span>
                    ) : (
                      <span className="chip bg-green-100 text-green-700">نشط</span>
                    )}
                  </td>
                  <td className="table-td">{formatDate(s.created_at)}</td>
                  <td className="table-td">
                    <Button variant="ghost" onClick={() => setSelected(s)}>تفاصيل</Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!students.length && <p className="p-6 text-center muted">لا توجد نتائج.</p>}
        </Card>
      )}

      <Modal open={!!selected} onClose={() => setSelected(null)} title="ملف الطالب">
        {selected && (
          <div className="space-y-4">
            <div className="space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-muted">الاسم</span><b>{selected.full_name || "—"}</b></div>
              <div className="flex justify-between"><span className="text-muted">البريد</span><b dir="ltr">{selected.email}</b></div>
              <div className="flex justify-between"><span className="text-muted">عدد الأبحاث</span><b>{selected.projects_count}</b></div>
              <div className="flex justify-between"><span className="text-muted">الحالة</span><b>{selected.is_suspended ? "موقوف" : "نشط"}</b></div>
            </div>
            <div className="flex gap-2">
              <Button
                variant={selected.is_suspended ? "primary" : "danger"}
                loading={busy}
                onClick={() => void toggleSuspend(selected)}
              >
                {selected.is_suspended ? "إعادة تفعيل الحساب" : "تعليق الحساب"}
              </Button>
              <Button variant="ghost" onClick={() => setSelected(null)}>إغلاق</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
