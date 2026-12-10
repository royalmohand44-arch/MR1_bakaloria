import { supabase, supabaseConfigured } from "./supabase";

export class ApiClientError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function authHeader(): Promise<Record<string, string>> {
  if (!supabaseConfigured) return {};
  try {
    const { data } = await supabase().auth.getSession();
    const token = data.session?.access_token;
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

export async function api<T = unknown>(
  path: string,
  options: { method?: string; body?: unknown; timeoutMs?: number } = {},
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 60_000);
  try {
    const res = await fetch(path, {
      method: options.method ?? "GET",
      headers: {
        "Content-Type": "application/json",
        ...(await authHeader()),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });
    const text = await res.text();
    let data: unknown = {};
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        // استجابة غير JSON (صفحة خطأ/حماية) — لا نعتبرها انهيار شبكة
        throw new ApiClientError(
          res.status,
          "BAD_RESPONSE",
          res.redirected
            ? "تم تحويل الطلب إلى صفحة تسجيل دخول — الحماية مفعّلة على النشر. استخدم النطاق الرئيسي للموقع."
            : `الخادم أعاد استجابة غير صالحة (${res.status}).`,
        );
      }
    }
    if (!res.ok) {
      const err = (data as { error?: { code?: string; message?: string } }).error;
      throw new ApiClientError(
        res.status,
        err?.code ?? "ERROR",
        err?.message ?? "حدث خطأ غير متوقع.",
      );
    }
    return data as T;
  } catch (e) {
    if (e instanceof ApiClientError) throw e;
    if ((e as Error).name === "AbortError") {
      throw new ApiClientError(408, "TIMEOUT", "انتهت مهلة الاتصال بالخادم.");
    }
    throw new ApiClientError(0, "NETWORK_ERROR", "تعذر الاتصال بالخادم. تحقق من اتصالك بالإنترنت.");
  } finally {
    clearTimeout(timer);
  }
}

/** تنزيل ملف (تصدير PDF/DOCX) */
export async function apiDownload(path: string, filename: string): Promise<void> {
  const res = await fetch(path, { headers: await authHeader() });
  if (!res.ok) {
    const text = await res.text();
    let message = "تعذر تنزيل الملف.";
    try {
      message = (JSON.parse(text) as { error?: { message?: string } }).error?.message ?? message;
    } catch {
      /* ignore */
    }
    throw new ApiClientError(res.status, "DOWNLOAD_FAILED", message);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** مفتاح idempotency مستقر لكل مشروع (يمنع تكرار طلب الدفع) */
export function paymentIdempotencyKey(projectId: string): string {
  const storageKey = `mr1_idem_${projectId}`;
  let key = localStorage.getItem(storageKey);
  if (!key) {
    key = `idem_${projectId}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(storageKey, key);
  }
  return key;
}
