import { useEffect, useState } from "react";
import { api, ApiClientError } from "../../lib/api";
import { formatDateTime, formatPrice } from "../../lib/format";
import { Alert, Button, Card, Select, Spinner, StatusBadge } from "../../components/ui";

interface PaymentRow {
  id: string;
  provider: string;
  provider_reference: string | null;
  amount: number;
  currency: string;
  status: string;
  failure_reason: string | null;
  created_at: string;
  profiles: { full_name: string; email: string } | null;
  research_projects: { title: string } | null;
}

export default function AdminPayments() {
  const [payments, setPayments] = useState<PaymentRow[] | null>(null);
  const [filter, setFilter] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = async (status = "") => {
    try {
      const d = await api<{ payments: PaymentRow[] }>(`/api/admin/payments${status ? `?status=${status}` : ""}`);
      setPayments(d.payments);
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : "تعذر التحميل.");
    }
  };

  useEffect(() => {
    void load(filter);
  }, [filter]);

  return (
    <div className="space-y-6 animate-fadeUp">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-extrabold">المدفوعات والطلبات</h1>
        <Select value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="">كل الحالات</option>
          <option value="pending">قيد الانتظار</option>
          <option value="paid">ناجحة</option>
          <option value="failed">فاشلة</option>
          <option value="refunded">مستردة</option>
        </Select>
      </div>

      {error && <Alert kind="error">{error}</Alert>}
      {notice && <Alert kind="warn">{notice}</Alert>}

      {payments === null ? (
        <Spinner />
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full">
            <thead className="bg-brand-700">
              <tr>
                <th className="table-th">التاريخ</th>
                <th className="table-th">الطالب</th>
                <th className="table-th">البحث</th>
                <th className="table-th">المبلغ</th>
                <th className="table-th">المرجع</th>
                <th className="table-th">الحالة</th>
                <th className="table-th">إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.id} className="border-t border-line">
                  <td className="table-td">{formatDateTime(p.created_at)}</td>
                  <td className="table-td">
                    <p className="font-bold">{p.profiles?.full_name || "—"}</p>
                    <p className="text-xs text-muted" dir="ltr">{p.profiles?.email}</p>
                  </td>
                  <td className="table-td">{p.research_projects?.title || "—"}</td>
                  <td className="table-td">{formatPrice(p.amount, p.currency)}</td>
                  <td className="table-td text-xs" dir="ltr">{p.provider_reference ?? "—"}</td>
                  <td className="table-td">
                    <StatusBadge status={p.status} kind="payment" />
                    {p.failure_reason && <p className="text-xs text-red-600">{p.failure_reason}</p>}
                  </td>
                  <td className="table-td">
                    <Button
                      variant="ghost"
                      onClick={() =>
                        setNotice(
                          "لا يمكن تغيير حالة الدفع يدويًا بشكل يتجاوز التحقق الموثوق. الاسترداد يتم عبر بوابة الدفع نفسها.",
                        )
                      }
                    >
                      خيارات
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!payments.length && <p className="p-6 text-center muted">لا توجد عمليات.</p>}
        </Card>
      )}
    </div>
  );
}
