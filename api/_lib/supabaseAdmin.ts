import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { getEnv, missingSetup } from "./env.js";
import { ApiError } from "./http.js";

let adminClient: SupabaseClient | null = null;

/** عميل الخادم (service role) — لا يصل للمتصفح أبدًا */
export function supabaseAdmin(): SupabaseClient {
  const env = getEnv();
  const missing = missingSetup();
  if (missing.length) {
    throw new ApiError(503, "SETUP_REQUIRED", `إعدادات الخادم ناقصة: ${missing.join(", ")}`);
  }
  if (!adminClient) {
    adminClient = createClient(env.supabaseUrl, env.supabaseServiceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return adminClient;
}

/** يتحقق من مستخدم الطلب عبر JWT المرسل من المتصفح */
export async function requireUser(authHeader: string | undefined): Promise<User> {
  if (!authHeader || !authHeader.toLowerCase().startsWith("bearer ")) {
    throw new ApiError(401, "UNAUTHENTICATED", "يجب تسجيل الدخول أولًا.");
  }
  const token = authHeader.slice(7).trim();
  const { data, error } = await supabaseAdmin().auth.getUser(token);
  if (error || !data.user) {
    throw new ApiError(401, "UNAUTHENTICATED", "جلسة غير صالحة أو منتهية.");
  }
  return data.user;
}

export interface ProfileRow {
  id: string;
  full_name: string;
  email: string;
  role: "student" | "admin";
  is_suspended: boolean;
}

export async function requireProfile(userId: string): Promise<ProfileRow> {
  const { data, error } = await supabaseAdmin()
    .from("profiles")
    .select("id, full_name, email, role, is_suspended")
    .eq("id", userId)
    .single();
  if (error || !data) throw new ApiError(404, "PROFILE_NOT_FOUND", "الملف الشخصي غير موجود.");
  if (data.is_suspended) {
    throw new ApiError(403, "ACCOUNT_SUSPENDED", "هذا الحساب موقوف. راجع إدارة المنصة.");
  }
  return data as ProfileRow;
}

export async function requireAdmin(authHeader: string | undefined): Promise<{ user: User; profile: ProfileRow }> {
  const user = await requireUser(authHeader);
  const profile = await requireProfile(user.id);
  if (profile.role !== "admin") {
    throw new ApiError(403, "FORBIDDEN", "هذه الصفحة للإدارة فقط.");
  }
  return { user, profile };
}

/** تدقيق الأحداث الإدارية المهمة */
export async function audit(adminId: string, action: string, details?: Record<string, unknown>): Promise<void> {
  await supabaseAdmin().from("admin_audit_logs").insert({ admin_id: adminId, action, details: details ?? {} });
}
