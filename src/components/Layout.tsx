import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { useAuth } from "../lib/auth";
import { supabaseConfigured } from "../lib/supabase";
import { Logo } from "./ui";
import { whatsappLink } from "../lib/contact";

function useTheme(): [string, () => void] {
  const [dark, setDark] = useState(() => localStorage.getItem("mr1_theme") === "dark");
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("mr1_theme", dark ? "dark" : "light");
  }, [dark]);
  return [dark ? "dark" : "light", () => setDark((d) => !d)];
}

export function PublicLayout() {
  const { user, isAdmin, signOut } = useAuth();
  const [theme, toggleTheme] = useTheme();
  const nav = useNavigate();
  const [menu, setMenu] = useState(false);

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-line bg-panel/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Link to="/" aria-label="MR1 Research Studio">
            <Logo />
          </Link>
          <nav className="hidden items-center gap-1 md:flex">
            <NavLink to="/#subjects" className="rounded-lg px-3 py-2 text-sm font-bold text-muted hover:text-ink">المواد</NavLink>
            <NavLink to="/#pricing" className="rounded-lg px-3 py-2 text-sm font-bold text-muted hover:text-ink">الأسعار</NavLink>
            <NavLink to="/#faq" className="rounded-lg px-3 py-2 text-sm font-bold text-muted hover:text-ink">الأسئلة الشائعة</NavLink>
          </nav>
          <div className="flex items-center gap-2">
            <button
              onClick={toggleTheme}
              className="grid h-9 w-9 place-items-center rounded-xl border border-line text-lg"
              aria-label="تبديل الوضع الداكن"
            >
              {theme === "dark" ? "☀️" : "🌙"}
            </button>
            {user ? (
              <>
                <Link to={isAdmin ? "/admin" : "/app"} className="btn-primary">
                  <span className="sm:hidden">{isAdmin ? "الإدارة" : "لوحتي"}</span>
                  <span className="hidden sm:inline">{isAdmin ? "لوحة الإدارة" : "لوحة الطالب"}</span>
                </Link>
                <button
                  className="btn-ghost"
                  onClick={async () => {
                    await signOut();
                    nav("/");
                  }}
                >
                  خروج
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn-ghost">تسجيل الدخول</Link>
                <Link to="/signup" className="btn-primary">إنشاء حساب</Link>
              </>
            )}
            <button className="grid h-9 w-9 place-items-center rounded-xl border border-line md:hidden" onClick={() => setMenu((m) => !m)}>
              ☰
            </button>
          </div>
        </div>
        {menu && (
          <div className="border-t border-line px-4 py-2 md:hidden">
            {[
              ["#subjects", "المواد"],
              ["#pricing", "الأسعار"],
              ["#faq", "الأسئلة الشائعة"],
            ].map(([href, label]) => (
              <a key={href} href={href} className="block rounded-lg px-3 py-2 text-sm font-bold text-muted" onClick={() => setMenu(false)}>
                {label}
              </a>
            ))}
          </div>
        )}
        {!supabaseConfigured && (
          <div className="bg-gold-300/30 px-4 py-2 text-center text-xs font-bold text-gold-600">
            وضع الإعداد: أضف VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY لتفعيل الحسابات وقاعدة البيانات.
          </div>
        )}
      </header>
      <main className="flex-1">
        <Outlet />
      </main>
      {/* زر واتساب عائم — طلب الخدمة */}
      <a
        href={whatsappLink()}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="تواصل عبر واتساب"
        className="fixed bottom-5 left-5 z-50 grid h-14 w-14 place-items-center rounded-full bg-[#25D366] text-white shadow-lg transition hover:scale-110"
      >
        <svg viewBox="0 0 24 24" className="h-7 w-7 fill-current" aria-hidden="true">
          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
        </svg>
      </a>
      <footer className="border-t border-line bg-panel">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Logo size="sm" />
            <p className="mt-3 text-sm leading-relaxed text-muted">
              منصة MR1 لطلاب تانية بكالوريا.
            </p>
          </div>
          <div>
            <h4 className="mb-3 font-display font-extrabold">روابط</h4>
            <ul className="space-y-2 text-sm text-muted">
              <li><a href="/#subjects" className="hover:text-ink">المواد الأربع</a></li>
              <li><a href="/#faq" className="hover:text-ink">الأسئلة الشائعة</a></li>
            </ul>
          </div>
          <div>
            <h4 className="mb-3 font-display font-extrabold">المواد</h4>
            <ul className="space-y-2 text-sm text-muted">
              <li>اللغة العربية</li>
              <li>اللغة الإنجليزية</li>
              <li>التاريخ</li>
              <li>البرمجة</li>
            </ul>
          </div>
          <div>
            <h4 className="mb-3 font-display font-extrabold">تنويه</h4>
            <p className="text-sm leading-relaxed text-muted">
              لا نقدم ضمانات للدرجات أو قبول البحث. المحتوى المُولَّد مساعدة للطالب وليس بديلًا عن مراجعته وتوثيق مصادره.
            </p>
          </div>
        </div>
        <div className="border-t border-line py-4 text-center text-xs text-muted">
          © {new Date().getFullYear()} MR1 Research Studio — جميع الحقوق محفوظة.
        </div>
      </footer>
    </div>
  );
}

export function AppLayout() {
  const { user, profile, isAdmin, signOut } = useAuth();
  const [theme, toggleTheme] = useTheme();
  const nav = useNavigate();
  const [menu, setMenu] = useState(false);
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-line bg-panel/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Link to="/app">
            <Logo size="sm" />
          </Link>
          <nav className="hidden items-center gap-1 md:flex">
            <NavLink to="/app" end className={({ isActive }) => `rounded-lg px-3 py-2 text-sm font-bold ${isActive ? "bg-brand-50 text-brand-800 dark:bg-brand-900/50 dark:text-brand-200" : "text-muted hover:text-ink"}`}>
              الرئيسية
            </NavLink>
            <NavLink to="/app/subjects" className={({ isActive }) => `rounded-lg px-3 py-2 text-sm font-bold ${isActive ? "bg-brand-50 text-brand-800 dark:bg-brand-900/50 dark:text-brand-200" : "text-muted hover:text-ink"}`}>
              إنشاء بحث
            </NavLink>
            <NavLink to="/app/projects" className={({ isActive }) => `rounded-lg px-3 py-2 text-sm font-bold ${isActive ? "bg-brand-50 text-brand-800 dark:bg-brand-900/50 dark:text-brand-200" : "text-muted hover:text-ink"}`}>
              أبحاثي
            </NavLink>
            <NavLink to="/app/account" className={({ isActive }) => `rounded-lg px-3 py-2 text-sm font-bold ${isActive ? "bg-brand-50 text-brand-800 dark:bg-brand-900/50 dark:text-brand-200" : "text-muted hover:text-ink"}`}>
              حسابي
            </NavLink>
          </nav>
          <div className="flex items-center gap-2">
            {isAdmin && (
              <Link to="/admin" className="btn-primary">
                <span className="sm:hidden">الإدارة</span>
                <span className="hidden sm:inline">لوحة الإدارة</span>
              </Link>
            )}
            <button onClick={toggleTheme} className="grid h-9 w-9 place-items-center rounded-xl border border-line" aria-label="الوضع الداكن">
              {theme === "dark" ? "☀️" : "🌙"}
            </button>
            <span className="hidden text-sm font-bold text-muted sm:block">{profile?.full_name || user?.email}</span>
            <button
              className="btn-ghost"
              onClick={async () => {
                await signOut();
                nav("/");
              }}
            >
              خروج
            </button>
            <button className="grid h-9 w-9 place-items-center rounded-xl border border-line md:hidden" onClick={() => setMenu((m) => !m)} aria-label="القائمة">
              ☰
            </button>
          </div>
        </div>
        {menu && (
          <div className="border-t border-line px-4 py-2 md:hidden">
            {[
              ["/app", "الرئيسية"],
              ["/app/subjects", "إنشاء بحث"],
              ["/app/projects", "أبحاثي"],
              ["/app/account", "حسابي"],
              ...(isAdmin ? [["/admin", "لوحة الإدارة"]] : []),
            ].map(([to, label]) => (
              <Link key={to} to={to} className="block rounded-lg px-3 py-2 text-sm font-bold text-muted hover:text-ink" onClick={() => setMenu(false)}>
                {label}
              </Link>
            ))}
          </div>
        )}
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <Outlet />
      </main>
      <footer className="border-t border-line py-4 text-center text-xs text-muted">
        MR1 Research Studio — مساحة الطالب
      </footer>
    </div>
  );
}
