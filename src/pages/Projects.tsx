import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, ApiClientError } from "../lib/api";
import { formatDate } from "../lib/format";
import { Alert, Card, EmptyState, Spinner, StatusBadge } from "../components/ui";

interface ProjectRow {
  id: string;
  title: string;
  status: string;
  answers_complete: boolean;
  created_at: string;
  updated_at: string;
  subjects: { slug: string; name: string } | null;
}

export default function Projects() {
  const [projects, setProjects] = useState<ProjectRow[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ projects: ProjectRow[] }>("/api/projects")
      .then((d) => setProjects(d.projects))
      .catch((e) => {
        setError(e instanceof ApiClientError ? e.message : "تعذر التحميل.");
        setProjects([]);
      });
  }, []);

  if (projects === null) return <Spinner label="جارٍ تحميل أبحاثك..." />;

  return (
    <div className="space-y-6 animate-fadeUp">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-extrabold sm:text-3xl">أبحاثي</h1>
        <Link to="/app/subjects" className="btn-primary">+ بحث جديد</Link>
      </div>

      {error && <Alert kind="error">{error}</Alert>}

      {!projects.length ? (
        <EmptyState
          title="لم تنشأ أي بحث بعد"
          desc="اختر مادة وأجب عن استبيانها لتحصل على مسودة بحث منظمة."
          action={<Link to="/app/subjects" className="btn-primary">ابدأ الآن</Link>}
        />
      ) : (
        <div className="space-y-3">
          {projects.map((p) => (
            <Card key={p.id} className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <Link to={`/app/projects/${p.id}`} className="font-display text-lg font-extrabold hover:text-brand-700">
                  {p.title || "بحث بدون عنوان بعد"}
                </Link>
                <p className="mt-1 text-xs text-muted">
                  {p.subjects?.name} • أُنشئ {formatDate(p.created_at)} • حُدّث {formatDate(p.updated_at)}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <StatusBadge status={p.status} />
                <Link to={`/app/projects/${p.id}`} className="btn-ghost">فتح المشروع</Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
