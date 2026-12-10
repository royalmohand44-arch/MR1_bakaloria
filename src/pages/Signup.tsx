import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase, supabaseConfigured } from "../lib/supabase";
import { Alert, Button, Card, Input } from "../components/ui";
import { signupSchema } from "@shared/validation";

export default function Signup() {
  const nav = useNavigate();
  const [form, setForm] = useState({ full_name: "", email: "", password: "", password_confirm: "" });
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    const parsed = signupSchema.safeParse(form);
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
      const { data, error: err } = await supabase().auth.signUp({
        email: parsed.data.email,
        password: parsed.data.password,
        options: {
          data: { full_name: parsed.data.full_name },
          emailRedirectTo: `${window.location.origin}/login`,
        },
      });
      if (err) {
        setError(err.message === "User already registered" ? "هذا البريد مسجَّل بالفعل." : err.message);
        return;
      }
      if (data.user && !data.session) {
        setDone(true); // التحقق من البريد مفعّل
      } else {
        nav("/app", { replace: true });
      }
    } catch {
      setError("تعذر إنشاء الحساب. حاول مرة أخرى.");
    } finally {
      setLoading(false);
    }
  };

  if (done) {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <Card className="animate-fadeUp text-center">
          <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-2xl bg-brand-50 text-3xl dark:bg-brand-900/40">✅</div>
          <h1 className="mb-2 font-display text-2xl font-extrabold">تم إنشاء الحساب</h1>
          <p className="muted leading-relaxed">
            أرسلنا رابط التحقق إلى بريدك الإلكتروني. اضغط على الرابط لتفعيل حسابك، ثم
            <Link to="/login" className="mx-1 font-bold text-brand-700 hover:underline">سجّل الدخول</Link>.
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <Card className="animate-fadeUp">
        <h1 className="mb-1 font-display text-2xl font-extrabold">إنشاء حساب</h1>
        <p className="mb-6 muted">انضم إلى MR1 Research Studio وابدأ مشروع بحثك</p>
        {error && <div className="mb-4"><Alert kind="error">{error}</Alert></div>}
        <form onSubmit={onSubmit} className="space-y-4">
          <Input
            label="الاسم الكامل"
            value={form.full_name}
            onChange={(e) => setForm({ ...form, full_name: e.target.value })}
            placeholder="مثال: أحمد محمد علي"
            required
          />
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
            autoComplete="new-password"
            hint="8 أحرف على الأقل، وتحتوي على حرف ورقم."
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            required
          />
          <Input
            label="تأكيد كلمة المرور"
            type="password"
            dir="ltr"
            autoComplete="new-password"
            value={form.password_confirm}
            onChange={(e) => setForm({ ...form, password_confirm: e.target.value })}
            required
          />
          <Button type="submit" loading={loading} className="w-full">
            إنشاء الحساب
          </Button>
        </form>
        <p className="mt-5 text-center text-sm">
          لديك حساب بالفعل؟
          <Link to="/login" className="mx-1 font-bold text-brand-700 hover:underline">سجّل الدخول</Link>
        </p>
      </Card>
    </div>
  );
}
