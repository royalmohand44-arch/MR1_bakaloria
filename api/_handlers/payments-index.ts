import type { VercelRequest, VercelResponse } from "@vercel/node";
import { handler, ok, fail, methodGuard, rateLimit, getClientIp, ApiError } from "../_lib/http.js";
import { supabaseAdmin, requireUser, requireProfile } from "../_lib/supabaseAdmin.js";
import { getOwnedProject, hasPaidPayment } from "../_lib/project.js";
import { getPaymentProvider, paymentProviderStatus } from "../_lib/payments/index.js";
import { paymentCreateSchema } from "../../shared/validation.js";

/**
 * إنشاء طلب دفع:
 * - العملية تُنشأ على الخادم فقط
 * - idempotency_key يمنع إنشاء طلب مكرر أو خصم مزدوج
 * - لا تُنشأ دفعة إن كانت هناك دفعة ناجحة سابقة للمشروع
 */
export default handler(async (req: VercelRequest, res: VercelResponse) => {
  const status = paymentProviderStatus();
  if (req.method === "GET") {
    // حالة بوابة الدفع (عامة) + سجل مدفوعات المستخدم إن كان مسجّلًا
    let myPayments: unknown[] = [];
    const authHeader = req.headers.authorization;
    if (authHeader) {
      try {
        const user = await requireUser(authHeader);
        const { data } = await supabaseAdmin()
          .from("payments")
          .select("id, project_id, provider, amount, currency, status, failure_reason, created_at")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(50);
        myPayments = data ?? [];
      } catch {
        myPayments = [];
      }
    }
    ok(res, { payments: status, my_payments: myPayments });
    return;
  }

  if (!methodGuard(req, res, ["GET", "POST"])) return;
  const user = await requireUser(req.headers.authorization);
  const profile = await requireProfile(user.id);
  const admin = supabaseAdmin();

  const rl = rateLimit(`pay-create:${user.id}`, 10, 60_000);
  if (!rl.allowed) return fail(res, 429, "RATE_LIMITED", "محاولات كثيرة، انتظر قليلًا.", { retryAfterSec: rl.retryAfterSec });

  const parsed = paymentCreateSchema.safeParse(req.body ?? {});
  if (!parsed.success) throw new ApiError(422, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "بيانات غير صالحة.");

  const project = await getOwnedProject(admin, parsed.data.project_id, user.id);
  if (!project.answers_complete) {
    throw new ApiError(409, "ANSWERS_INCOMPLETE", "أكمل الاستبيان قبل الدفع.");
  }
  if (await hasPaidPayment(admin, project.id)) {
    throw new ApiError(409, "ALREADY_PAID", "هذا البحث مدفوع بالفعل.");
  }

  const { data: subject } = await admin
    .from("subjects")
    .select("name, price, currency")
    .eq("id", project.subject_id)
    .single();
  if (!subject) throw new ApiError(404, "SUBJECT_NOT_FOUND", "المادة غير موجودة.");

  // idempotency: إن وُجد طلب سابق بنفس المفتاح نعيده بدل إنشاء طلب جديد
  const { data: existing } = await admin
    .from("payments")
    .select("id, provider, provider_reference, amount, currency, status, created_at")
    .eq("idempotency_key", parsed.data.idempotency_key)
    .maybeSingle();
  if (existing) return ok(res, { payment: existing, reused: true });

  const provider = getPaymentProvider();
  if (!provider.isConfigured()) {
    // حالة صريحة — لا زر دفع وهمي ولا إيهام بنجاح
    return fail(res, 503, "PAYMENT_PROVIDER_NOT_CONFIGIFIED", status.notice, { provider: status.provider });
  }

  const reference = `mr1_${project.id.slice(0, 8)}_${Date.now().toString(36)}`;
  const order = await provider.createOrder({
    amount: Number(subject.price),
    currency: subject.currency || "EGP",
    reference,
    description: `بحث ${subject.name} — ${project.title || project.id.slice(0, 8)}`,
    customer: { id: profile.id, email: profile.email, name: profile.full_name },
    returnUrl: `${new URL(req.headers.origin || "http://localhost:5173").origin}/app/projects/${project.id}?payment=check`,
  });

  const { data: payment, error: pErr } = await admin
    .from("payments")
    .insert({
      user_id: profile.id,
      project_id: project.id,
      provider: provider.name,
      provider_reference: order.providerReference,
      idempotency_key: parsed.data.idempotency_key,
      amount: Number(subject.price),
      currency: subject.currency || "EGP",
      status: "pending",
      metadata: { reference, sandbox: provider.name === "mock" },
    })
    .select("id, provider, provider_reference, amount, currency, status, created_at")
    .single();
  if (pErr || !payment) {
    if (pErr?.code === "23505") {
      const { data: dup } = await admin
        .from("payments")
        .select("id, provider, provider_reference, amount, currency, status, created_at")
        .eq("idempotency_key", parsed.data.idempotency_key)
        .maybeSingle();
      return ok(res, { payment: dup, reused: true });
    }
    return fail(res, 500, "DB_ERROR", "تعذر إنشاء طلب الدفع.");
  }

  ok(res, {
    payment,
    redirectUrl: order.redirectUrl ?? null,
    sandbox: provider.name === "mock",
    notice: provider.name === "mock" ? "بيئة تجريبية — لا يتم خصم أي مبلغ." : undefined,
  });
});
