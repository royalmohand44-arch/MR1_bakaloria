import { NavLink, Outlet, Link } from "react-router-dom";
import { useAuth } from "../../lib/auth";
import { Logo } from "../../components/ui";

const NAV = [
  ["/admin", "لوحة المعلومات", "📊", true],
  ["/admin/students", "الطلاب", "👥", false],
  ["/admin/subjects", "المواد والأسعار", "📚", false],
  ["/admin/questionnaires", "الاستبيانات", "📝", false],
  ["/admin/payments", "المدفوعات", "💳", false],
  ["/admin/codes", "أكواد التفعيل", "🎟️", false],
  ["/admin/ai", "استهلاك الذكاء الاصطناعي", "🤖", false],
  ["/admin/settings", "إعدادات النظام", "⚙️", false],
] as const;

export default function AdminLayout() {
  const { profile, signOut } = useAuth();
  return (
    <div className="flex min-h-screen">
      <aside className="hidden w-64 shrink-0 flex-col border-l border-line bg-panel p-4 lg:flex">
        <Link to="/admin" className="mb-6">
          <Logo size="sm" />
        </Link>
        <nav className="flex-1 space-y-1">
          {NAV.map(([to, label, icon, end]) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
                  isActive
                    ? "bg-brand-700 text-white"
                    : "text-muted hover:bg-line/60 hover:text-ink"
                }`
              }
            >
              <span>{icon}</span>
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-4 space-y-2 border-t border-line pt-4">
          <p className="text-xs text-muted">مسجّل الدخول:</p>
          <p className="text-sm font-bold">{profile?.full_name || profile?.email}</p>
          <Link to="/app" className="btn-ghost w-full">مساحة الطالب</Link>
          <Link to="/app" className="btn-ghost w-full text-center">مساحة الطالب</Link>
          <button className="btn-ghost w-full" onClick={() => void signOut()}>تسجيل الخروج</button>
        </div>
      </aside>

      <div className="flex-1">
        <header className="sticky top-0 z-40 flex items-center gap-3 border-b border-line bg-panel/90 px-4 py-3 backdrop-blur">
          <div className="lg:hidden">
            <Logo size="sm" />
          </div>
          <div className="flex-1" />
          <Link to="/app" className="btn-ghost text-xs">مساحة الطالب</Link>
          <span className="chip bg-gold-300/40 text-gold-600">لوحة الإدارة</span>
        </header>
        <main className="mx-auto max-w-5xl px-4 py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
