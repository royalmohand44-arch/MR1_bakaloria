import { useEffect, useState } from "react";
import { api, ApiClientError } from "../../lib/api";
import { Alert, Button, Card, Input, Spinner } from "../../components/ui";

interface SettingRow {
  setting_key: string;
  setting_value: unknown;
  updated_at: string;
}

export default function AdminSettings() {
  const [settings, setSettings] = useState<SettingRow[] | null>(null);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    api<{ settings: SettingRow[] }>("/api/admin/settings")
      .then((d) => {
        setSettings(d.settings);
        setEdits(
          Object.fromEntries(d.settings.map((s) => [s.setting_key, JSON.stringify(s.setting_value)])),
        );
      })
      .catch((e) => setError(e instanceof ApiClientError ? e.message : "تعذر التحميل."));
  }, []);

  const save = async (key: string) => {
    setBusy(key);
    setError("");
    setInfo("");
    try {
      const value = JSON.parse(edits[key] ?? "null");
      await api("/api/admin/settings", { method: "PUT", body: { setting_key: key, setting_value: value } });
      setInfo(`تم حفظ الإعداد: ${key}`);
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : "قيمة غير صالحة (يجب أن تكون JSON صحيحًا).");
    } finally {
      setBusy(null);
    }
  };

  if (error && !settings) return <Alert kind="error">{error}</Alert>;
  if (!settings) return <Spinner label="جارٍ التحميل..." />;

  return (
    <div className="space-y-6 animate-fadeUp">
      <div>
        <h1 className="font-display text-2xl font-extrabold">إعدادات النظام</h1>
        <p className="mt-2 text-muted">
          القيم بصيغة JSON. مثال للنص: <code dir="ltr">"gemini-2.5-flash"</code> وللرقم: <code dir="ltr">20</code>
        </p>
      </div>

      {error && <Alert kind="error">{error}</Alert>}
      {info && <Alert kind="success">{info}</Alert>}

      {settings.map((s) => (
        <Card key={s.setting_key}>
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-[220px] flex-1">
              <label className="label" dir="ltr">{s.setting_key}</label>
              <Input
                dir="ltr"
                value={edits[s.setting_key] ?? ""}
                onChange={(e) => setEdits({ ...edits, [s.setting_key]: e.target.value })}
              />
            </div>
            <Button loading={busy === s.setting_key} onClick={() => void save(s.setting_key)}>
              حفظ
            </Button>
          </div>
        </Card>
      ))}

      <Alert kind="info">
        🔐 متغيرات الحساسة (مفاتيح Gemini وبوابة الدفع ومفتاح الخدمة) تُضبط في متغيرات بيئة الخادم فقط —
        ولا يمكن تعديلها من هذه الصفحة.
      </Alert>
    </div>
  );
}
