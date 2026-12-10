import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, ApiClientError } from "../lib/api";
import { useAuth } from "../lib/auth";
import { formatDate } from "../lib/format";
import { Alert, Button, Card, EmptyState, Spinner, StatusBadge } from "../components/ui";

interface ProjectRow {
  id: string;
  title: string;
  status: string;
  answers_complete: boolean;
  created_at: string;
  updated_at: string;
  subjects: { slug: string; name: string } | null;
}

export default function Dashboard() {
  const { profile, user } = useAuth();
  const [projects, setProjects] = useState<ProjectRow[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ projects: ProjectRow[] }>("/api/projects")
      .then((d) => setProjects(d.projects))
      .catch((e) => {
        setError(e instanceof ApiClientError ? e.message : "تعذر تحميل البيانات.");
        setProjects([]);
      });
  }, []);

  if (projects === null && !error) return <Spinner label="جارٍ تحميل لوحتك..." />;

  return (
    <div className="space-y-8 animate-fadeUp">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold sm:text-3xl">
            أهلًا {profile?.full_name?.split(" ")[0] || "بك"} 👋
          </h1>
          <p className="mt-1 text-muted">إليك ملخص أبحاثك وخطوتك التالية.</p>
        </div>
        <Link to="/app/subjects" className="btn-primary">+ إنشاء بحث جديد</Link>
      </div>

      {error && <Alert kind="error">{error}</Alert>}

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-sm font-bold text-muted">عدد أبحاثي</p>
          <p className="mt-2 font-display text-3xl font-extrabold text-brand-700">{projects?.length ?? 0}</p>
        </Card>
        <Card>
          <p className="text-sm font-bold text-muted">أبحاث جاهزة</p>
          <p className="mt-2 font-display text-3xl font-extrabold text-green-600">
            {projects?.filter((p) => p.status === "generated").length ?? 0}
          </p>
        </Card>
        <Card>
          <p className="text-sm font-bold text-muted">بانتظار الدفع</p>
          <p className="mt-2 font-display text-3xl font-extrabold text-gold-600">
            {projects?.filter((p) => p.status === "awaiting_payment").length ?? 0}
          </p>
        </Card>
      </div>

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="section-title">أحدث أبحاثي</h2>
          <Link to="/app/projects" className="text-sm font-bold text-brand-700 hover:underline">عرض الكل ←</Link>
        </div>
        {!projects?.length ? (
          <EmptyState
            title="لا توجد أبحاث بعد"
            desc="اختر مادة وابدأ بالإجابة عن استبيان البحث — يمكنك الحفظ والمراجعة في أي وقت."
            action={<Link to="/app/subjects" className="btn-primary">إنشاء أول بحث</Link>}
          />
        ) : (
          <div className="space-y-3">
            {projects.slice(0, 5).map((p) => (
              <Card key={p.id} className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <Link to={`/app/projects/${p.id}`} className="font-display font-extrabold hover:text-brand-700">
                    {p.title || "بحث بدون عنوان بعد"}
                  </Link>
                  <p className="mt-1 text-xs text-muted">
                    {p.subjects?.name} • آخر تحديث: {formatDate(p.updated_at)}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge status={p.status} />
                  <Link to={`/app/projects/${p.id}`} className="btn-ghost">فتح</Link>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      <Card className="flex flex-wrap items-center justify-between gap-4 bg-brand-50/60 dark:bg-brand-900/30">
        <div>
          <h3 className="font-display font-extrabold">حسابك</h3>
          <p className="text-sm text-muted">{user?.email}</p>
        </div>
        <Link to="/app/account" className="btn-ghost">إدارة الحساب والمدفوعات</Link>
      </Card>
    </div>
  );
}
