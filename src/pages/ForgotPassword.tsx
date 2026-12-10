import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { supabase, supabaseConfigured } from "../lib/supabase";
import { Alert, Button, Card, Input } from "../components/ui";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (!supabaseConfigured) {
      setError("المصادقة غير مُعدّة بعد.");
      return;
    }
    setLoading(true);
    try {
      const { error: err } = await supabase().auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/login`,
      });
      if (err) {
        setError(err.message);
        return;
      }
      setDone(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <Card className="animate-fadeUp">
        <h1 className="mb-2 font-display text-2xl font-extrabold">استعادة كلمة المرور</h1>
        {done ? (
          <Alert kind="success">
            إذا كان البريد مسجَّلًا لدينا فسيصلك رابط إعادة التعيين قريبًا. تحقق من صندوق الوارد (ومجلد الرسائل غير المرغوبة).
          </Alert>
        ) : (
          <>
            <p className="mb-6 muted">أدخل بريدك الإلكتروني وسنرسل لك رابطًا لإعادة تعيين كلمة المرور.</p>
            {error && <div className="mb-4"><Alert kind="error">{error}</Alert></div>}
            <form onSubmit={onSubmit} className="space-y-4">
              <Input label="البريد الإلكتروني" type="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} required />
              <Button type="submit" loading={loading} className="w-full">إرسال الرابط</Button>
            </form>
          </>
        )}
        <p className="mt-5 text-center text-sm">
          <Link to="/login" className="font-bold text-brand-700 hover:underline">العودة لتسجيل الدخول</Link>
        </p>
      </Card>
    </div>
  );
}
