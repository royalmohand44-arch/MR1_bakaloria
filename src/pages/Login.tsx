import { useState, type FormEvent } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { supabase, supabaseConfigured } from "../lib/supabase";
import { useAuth } from "../lib/auth";
import { Alert, Button, Card, Input } from "../components/ui";
import { loginSchema } from "@shared/validation";

export default function Login() {
  const nav = useNavigate();
  const loc = useLocation();
  const { isAdmin } = useAuth();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    const parsed = loginSchema.safeParse(form);
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }
    if (!supabaseConfigured) {
      setError("المصادقة غير مُعدّة بعد: تحقق من إعدادات Supabase في متغيرات البيئة.");
      return;
    }
    setLoading(true);
    try {
      const { data, error: err } = await supabase().auth.signInWithPassword(parsed.data);
      if (err) {
        setError(err.message === "Invalid login credentials" ? "البريد الإلكتروني أو كلمة المرور غير صحيحة." : err.message);
        return;
      }
      if (!data.user?.email_confirmed_at && data.user) {
        setInfo("تم تسجيل الدخول، لكن يُفضّل تأكيد بريدك الإلكتروني للحصول على كل المزايا.");
      }
      const from = (loc.state as { from?: string } | null)?.from;
      nav(from && !from.startsWith("/admin") ? from : "/app", { replace: true });
    } catch {
      setError("تعذر تسجيل الدخول. حاول مرة أخرى.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <Card className="animate-fadeUp">
        <h1 className="mb-1 font-display text-2xl font-extrabold">تسجيل الدخول</h1>
        <p className="mb-6 muted">أهلاً بعودتك إلى MR1 Research Studio</p>
        {error && <div className="mb-4"><Alert kind="error">{error}</Alert></div>}
        {info && <div className="mb-4"><Alert kind="warn">{info}</Alert></div>}
        <form onSubmit={onSubmit} className="space-y-4">
          <Input
            label="البريد الإلكتروني"
            type="email"
            dir="ltr"
            autoComplete="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            required
          />
          <Input
            label="كلمة المرور"
            type="password"
            dir="ltr"
            autoComplete="current-password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            required
          />
          <Button type="submit" loading={loading} className="w-full">
            دخول
          </Button>
        </form>
        <div className="mt-5 flex items-center justify-between text-sm">
          <Link to="/forgot-password" className="font-bold text-brand-700 hover:underline">نسيت كلمة المرور؟</Link>
          <Link to="/signup" className="font-bold text-brand-700 hover:underline">إنشاء حساب جديد</Link>
        </div>
      </Card>
    </div>
  );
}
