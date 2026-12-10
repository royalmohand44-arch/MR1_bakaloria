import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { useAuth } from "../lib/auth";
import { supabaseConfigured } from "../lib/supabase";
import { Logo } from "./ui";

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
            <NavLink to="/#how" className="rounded-lg px-3 py-2 text-sm font-bold text-muted hover:text-ink">كيف تعمل</NavLink>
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
                <Link to={isAdmin ? "/admin" : "/app"} className="btn-primary hidden sm:inline-flex">
                  {isAdmin ? "لوحة الإدارة" : "لوحة الطالب"}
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
              ["#how", "كيف تعمل"],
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
      <footer className="border-t border-line bg-panel">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Logo size="sm" />
            <p className="mt-3 text-sm leading-relaxed text-muted">
              منصة تعليمية تساعد طلاب تانية بكالوريا على إعداد مشروعات البحث بحوثًا منظمة، بأسئلة ثابتة وكتابة يراجعها الطالب بنفسه.
            </p>
          </div>
          <div>
            <h4 className="mb-3 font-display font-extrabold">روابط</h4>
            <ul className="space-y-2 text-sm text-muted">
              <li><a href="/#how" className="hover:text-ink">كيف تعمل المنصة</a></li>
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
  const { user, profile, signOut } = useAuth();
  const [theme, toggleTheme] = useTheme();
  const nav = useNavigate();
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
          </div>
        </div>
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
