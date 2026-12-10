import { useEffect, useState } from "react";
import { api, ApiClientError } from "../../lib/api";
import { formatDateTime } from "../../lib/format";
import { Alert, Card, Spinner } from "../../components/ui";

interface LogRow {
  id: string;
  model: string;
  input_tokens: number | null;
  output_tokens: number | null;
  status: string;
  error: string | null;
  created_at: string;
  profiles: { full_name: string; email: string } | null;
}

export default function AdminAiUsage() {
  const [logs, setLogs] = useState<LogRow[] | null>(null);
  const [limits, setLimits] = useState<Record<string, unknown>>({});
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ logs: LogRow[]; limits: Record<string, unknown> }>("/api/admin/ai-usage")
      .then((d) => {
        setLogs(d.logs);
        setLimits(d.limits);
      })
      .catch((e) => setError(e instanceof ApiClientError ? e.message : "تعذر التحميل."));
  }, []);

  if (error) return <Alert kind="error">{error}</Alert>;
  if (!logs) return <Spinner label="جارٍ تحميل السجل..." />;

  return (
    <div className="space-y-6 animate-fadeUp">
      <h1 className="font-display text-2xl font-extrabold">استهلاك الذكاء الاصطناعي</h1>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["النموذج الحالي", String(limits.gemini_model ?? "—")],
          ["الحد اليومي لكل طالب", String(limits.ai_daily_limit_per_user ?? "—")],
          ["سعر الألف رمز إدخال", String(limits.gemini_price_per_1k_input ?? "—")],
          ["سعر الألف رمز إخراج", String(limits.gemini_price_per_1k_output ?? "—")],
        ].map(([label, value]) => (
          <Card key={label}>
            <p className="text-sm font-bold text-muted">{label}</p>
            <p className="mt-2 font-display text-xl font-extrabold">{value}</p>
          </Card>
        ))}
      </div>

      <Card className="overflow-x-auto p-0">
        <table className="w-full">
          <thead className="bg-brand-700">
            <tr>
              <th className="table-th">الوقت</th>
              <th className="table-th">الطالب</th>
              <th className="table-th">النموذج</th>
              <th className="table-th">إدخال</th>
              <th className="table-th">إخراج</th>
              <th className="table-th">الحالة</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((l) => (
              <tr key={l.id} className="border-t border-line">
                <td className="table-td">{formatDateTime(l.created_at)}</td>
                <td className="table-td">{l.profiles?.full_name || l.profiles?.email || "—"}</td>
                <td className="table-td text-xs" dir="ltr">{l.model}</td>
                <td className="table-td">{l.input_tokens ?? "—"}</td>
                <td className="table-td">{l.output_tokens ?? "—"}</td>
                <td className="table-td">
                  {l.status === "success" ? (
                    <span className="chip bg-green-100 text-green-700">نجاح</span>
                  ) : (
                    <span className="chip bg-red-100 text-red-700" title={l.error ?? ""}>فشل</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!logs.length && <p className="p-6 text-center muted">لا توجد عمليات بعد.</p>}
      </Card>
    </div>
  );
}
