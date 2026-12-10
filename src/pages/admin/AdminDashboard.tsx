import { useEffect, useState } from "react";
import { api, ApiClientError } from "../../lib/api";
import { formatPrice } from "../../lib/format";
import { Alert, Card, Spinner } from "../../components/ui";

interface Stats {
  students: number;
  projects: number;
  payments: { paid: number; failed: number; pending: number; totalSales: number };
  ai: { calls: number; errors: number; inputTokens: number; outputTokens: number };
  topSubjects: Array<{ name: string; count: number }>;
}

export default function AdminDashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<Stats>("/api/admin/stats")
      .then(setStats)
      .catch((e) => setError(e instanceof ApiClientError ? e.message : "تعذر التحميل."));
  }, []);

  if (error) return <Alert kind="error">{error}</Alert>;
  if (!stats) return <Spinner label="جارٍ تحميل الإحصائيات..." />;

  const cards: Array<[string, string | number, string]> = [
    ["عدد الطلاب", stats.students, "👥"],
    ["عدد الأبحاث", stats.projects, "📚"],
    ["المدفوعات الناجحة", stats.payments.paid, "✅"],
    ["المدفوعات الفاشلة", stats.payments.failed, "❌"],
    ["قيد الانتظار", stats.payments.pending, "⏳"],
    ["إجمالي المبيعات", formatPrice(stats.payments.totalSales), "💰"],
    ["استدعاءات Gemini", stats.ai.calls, "🤖"],
    ["أخطاء Gemini", stats.ai.errors, "⚠️"],
  ];

  return (
    <div className="space-y-6 animate-fadeUp">
      <h1 className="font-display text-2xl font-extrabold">لوحة المعلومات</h1>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map(([label, value, icon]) => (
          <Card key={label}>
            <div className="flex items-center justify-between">
              <p className="text-sm font-bold text-muted">{label}</p>
              <span className="text-xl">{icon}</span>
            </div>
            <p className="mt-2 font-display text-2xl font-extrabold">{value}</p>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-4 font-display font-extrabold">أكثر المواد طلبًا</h2>
          {!stats.topSubjects.length ? (
            <p className="muted">لا توجد بيانات بعد.</p>
          ) : (
            <div className="space-y-3">
              {stats.topSubjects.map((s) => (
                <div key={s.name}>
                  <div className="mb-1 flex justify-between text-sm font-bold">
                    <span>{s.name}</span>
                    <span>{s.count}</span>
                  </div>
                  <div className="h-2 rounded-full bg-line">
                    <div
                      className="h-full rounded-full bg-brand-600"
                      style={{ width: `${Math.min(100, (s.count / Math.max(1, stats.topSubjects[0].count)) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
        <Card>
          <h2 className="mb-4 font-display font-extrabold">استهلاك الذكاء الاصطناعي</h2>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-muted">إجمالي الاستدعاءات</span><b>{stats.ai.calls}</b></div>
            <div className="flex justify-between"><span className="text-muted">الاستدعاءات الناجحة</span><b>{stats.ai.calls - stats.ai.errors}</b></div>
            <div className="flex justify-between"><span className="text-muted">الأخطاء</span><b>{stats.ai.errors}</b></div>
            <div className="flex justify-between"><span className="text-muted">رموز الإدخال</span><b>{stats.ai.inputTokens.toLocaleString("ar-EG")}</b></div>
            <div className="flex justify-between"><span className="text-muted">رموز الإخراج</span><b>{stats.ai.outputTokens.toLocaleString("ar-EG")}</b></div>
          </div>
        </Card>
      </div>
    </div>
  );
}
