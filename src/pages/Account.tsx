import { useEffect, useState } from "react";
import { api, ApiClientError } from "../lib/api";
import { useAuth } from "../lib/auth";
import { formatDateTime, formatPrice } from "../lib/format";
import { Alert, Button, Card, Input, Spinner, StatusBadge } from "../components/ui";

interface PaymentRow {
  id: string;
  project_id: string;
  provider: string;
  amount: number;
  currency: string;
  status: string;
  failure_reason?: string | null;
  created_at: string;
}

interface CreditRow {
  id: string;
  subject_id: string | null;
  subject_name: string | null;
  consumed_at: string | null;
  created_at: string;
}

export default function Account() {
  const { profile, user, refreshProfile } = useAuth();
  const [payments, setPayments] = useState<PaymentRow[] | null>(null);
  const [name, setName] = useState(profile?.full_name ?? "");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [saving, setSaving] = useState(false);
  const [code, setCode] = useState("");
  const [redeeming, setRedeeming] = useState(false);
  const [credits, setCredits] = useState<{ remaining: number; credits: CreditRow[] } | null>(null);

  useEffect(() => {
    setName(profile?.full_name ?? "");
  }, [profile?.full_name]);

  useEffect(() => {
    api<{ my_payments: PaymentRow[] }>("/api/payments")
      .then((d) => setPayments(d.my_payments ?? []))
      .catch(() => setPayments([]));
    api<{ remaining: number; credits: CreditRow[] }>("/api/codes/credits")
      .then(setCredits)
      .catch(() => setCredits({ remaining: 0, credits: [] }));
  }, []);

  const redeemCode = async () => {
    setError("");
    setInfo("");
    if (!code.trim()) {
      setError("أدخل كود التفعيل أولًا.");
      return;
    }
    setRedeeming(true);
    try {
      const d = await api<{ kind: string; granted: number }>("/api/codes/redeem", {
        method: "POST",
        body: { code: code.trim() },
      });
      setInfo(
        d.kind === "package"
          ? "تم تفعيل كود الباكدج — أُضيفت أرصدة المواد الأربعة إلى حسابك."
          : "تم تفعيل الكود — أُضيف رصيد مشروع واحد إلى حسابك.",
      );
      setCode("");
      const c = await api<{ remaining: number; credits: CreditRow[] }>("/api/codes/credits");
      setCredits(c);
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : "تعذر تفعيل الكود.");
    } finally {
      setRedeeming(false);
    }
  };

  const saveName = async () => {
    setSaving(true);
    setError("");
    setInfo("");
    try {
      const { supabase, supabaseConfigured } = await import("../lib/supabase");
      if (!supabaseConfigured) throw new Error("not configured");
      const { error: err } = await supabase()
        .from("profiles")
        .update({ full_name: name })
        .eq("id", user!.id);
      if (err) throw err;
      await refreshProfile();
      setInfo("تم حفظ البيانات.");
    } catch {
      setError("تعذر حفظ البيانات.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 animate-fadeUp">
      <h1 className="font-display text-2xl font-extrabold sm:text-3xl">حسابي</h1>

      {error && <Alert kind="error">{error}</Alert>}
      {info && <Alert kind="success">{info}</Alert>}

      <Card className="space-y-4">
        <h2 className="font-display text-lg font-extrabold">بيانات الحساب</h2>
        <Input label="الاسم الكامل" value={name} onChange={(e) => setName(e.target.value)} />
        <Input label="البريد الإلكتروني" value={user?.email ?? ""} dir="ltr" readOnly disabled />
        <p className="text-xs text-muted">
          لاستعادة كلمة المرور استخدم صفحة «نسيت كلمة المرور» من شاشة الدخول.
        </p>
        <Button loading={saving} onClick={() => void saveName()}>حفظ التغييرات</Button>
      </Card>

      <Card className="space-y-4">
        <h2 className="font-display text-lg font-extrabold">🎟️ كود التفعيل</h2>
        <p className="text-sm leading-relaxed text-muted">
          عند شراء كود تفعيل (مشروع واحد أو باكدج الأربعة) أدخله هنا ليُضاف إلى رصيدك،
          ثم استخدمه من صفحة المشروع عند التفعيل.
        </p>
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[220px] flex-1">
            <Input label="الكود" value={code} onChange={(e) => setCode(e.target.value)} placeholder="MR1-XXXXXXXXXX" />
          </div>
          <Button loading={redeeming} onClick={() => void redeemCode()}>تفعيل الكود</Button>
        </div>
        {credits && (
          <div className="rounded-xl border border-line bg-surface p-3 text-sm">
            <p className="font-bold">
              الرصيد المتاح: <span className="text-brand-700">{credits.remaining}</span>
            </p>
            {credits.credits.filter((c) => !c.consumed_at).length > 0 && (
              <ul className="mt-2 space-y-1 text-muted">
                {credits.credits
                  .filter((c) => !c.consumed_at)
                  .map((c) => (
                    <li key={c.id}>• {c.subject_name ?? "أي مادة"}</li>
                  ))}
              </ul>
            )}
          </div>
        )}
      </Card>

      <Card className="space-y-4">
        <h2 className="font-display text-lg font-extrabold">سجل المدفوعات</h2>
        {payments === null ? (
          <Spinner />
        ) : payments.length === 0 ? (
          <p className="muted">لا توجد عمليات دفع بعد. تظهر هنا كل عملياتك بعد إتمامها.</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full">
              <thead className="bg-brand-700">
                <tr>
                  <th className="table-th">التاريخ</th>
                  <th className="table-th">المبلغ</th>
                  <th className="table-th">المزود</th>
                  <th className="table-th">الحالة</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id} className="border-t border-line">
                    <td className="table-td">{formatDateTime(p.created_at)}</td>
                    <td className="table-td">{formatPrice(p.amount, p.currency)}</td>
                    <td className="table-td">{p.provider}</td>
                    <td className="table-td"><StatusBadge status={p.status} kind="payment" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="text-xs text-muted">
          ملاحظة: كل عملية دفع مرتبطة بمشروعك وتظهر أيضًا داخل صفحة المشروع. لا نخزين أي بيانات بطاقات بنكية.
        </p>
      </Card>
    </div>
  );
}
