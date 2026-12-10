# MR1 Research Studio 🎓

منصة تجارية حقيقية لإعداد مشروعات البحث لطلاب **تانية باكالوريا** (الثانوية العامة المصرية) بأربعة مواد،
مع استبيانات ثابتة، ودفع موثوق، وإنشاء مسودة بحث بالذكاء الاصطناعي (Gemini)، ومحرر كامل، وتصدير PDF/DOCX.

> ⚠️ المنصة أداة مساعدة — لا تضمن درجات أو قبول البحث. الطالب هو المسؤول الأخير عن مراجعة البحث والمراجع.

---

## المكونات

| المسار | الوصف |
|---|---|
| `src/` | واجهة React 18 + TypeScript + Tailwind (RTL عربي، وضع ليلي، متجاوبة) |
| `api/` | نقاط API على Vercel Functions (نفسها تعمل محليًا عبر `server/dev-api.ts`) |
| `api/_lib/` | الطبقة الخلفية: Supabase Admin، Gemini، التصدير، المدفوعات، الحماية |
| `shared/` | الأنواع ومخططات التحقق (zod) المشتركة |
| `supabase/migrations/` | الهيكل (0001) + البذور (0002): 10 جداول + RLS + 4 استبيانات ثابتة |
| `server/dev-api.ts` | خادم API محلي للتطوير والمعاينة |
| `tool/`, `output/`, `data/` | أداة توليد PDF السابقة (Python) ومخرجاتها — كما هي |
| `docs/QA_CHECKLIST.md` | سيناريوهات الاختبار الـ 18 |

## البنية المعمارية

- **الأدوار**: طالب / مدير — التحقق من الدور على الخادم + RLS على قاعدة البيانات (ليس بإخفاء الأزرار).
- **الاستبيانات**: أسئلة ثابتة لكل مادة (نفس الترتيب والصياغة لكل الطلاب) — لا تُولَّد بالذكاء الاصطناعي إطلاقًا، وتُدار من قاعدة البيانات.
- **الدفع**: طلب دفع يُنشأ على الخادم (idempotency_key يمنع التكرار)، والحالة تُحدَّث عبر **Webhook موثوق فقط** (توقيع + تحقق مبلغ). لا تغيير حالة يدوي يتجاوز التحقق. لا تخزين بيانات بطاقات. طبقة **Payment Adapter** جاهزة لبوابات مصرية (Paymob/valu/Fawry).
- **Gemini**: استدعاء من الخادم فقط (المفتاح في متغيرات بيئة الخادم — لا يصل للمتصفح أبدًا). قواعد جودة صارمة: لا مصادر مختلقة، لا أرقام مخترعة، الرأي ≠ حقيقة، تنبيهات مراجعة، مراجع مقترحة منفصلة عن الموثقة.
- **التصدير**: PDF (pdfkit + خطوط Amiri مع تشكيل عربي كامل وترقيم صفحات وغلاف) و DOCX (docx مع `bidirectional` للاتجاه الصحيح) — من الخادم مباشرة.
- **النسخ**: كل إعادة إنشاء/استعادة تُنشئ نسخة في `research_revisions` يمكن استعادتها.

## التشغيل المحلي

```bash
# 1) التثبيت
npm install

# 2) متغيرات البيئة
cp .env.example .env
# ثم املأ القيم (انظر الأسفل)

# 3) خادم API المحلي (المنفذ 8787)
npm run dev:api

# 4) الواجهة (المنفذ 5173 — وكيل /api → 8787)
npm run dev
```

### الاختبارات والبناء

```bash
npm test          # اختبارات vitest (التشكيل العربي، التحقق، المدفوعات، Gemini)
npm run build     # tsc --noEmit + vite build
```

## إعداد Supabase

1. أنشئ مشروعًا في [supabase.com](https://supabase.com) (أو استخدم مشروع `mr1-research-studio`).
2. من SQL Editor أو عبر المزدوج، طبّق بالترتيب:
   - `supabase/migrations/0001_schema.sql`
   - `supabase/migrations/0002_seed.sql`
3. من **Project Settings → API** انسخ:
   - `Project URL` → `VITE_SUPABASE_URL`
   - `anon public` key → `VITE_SUPABASE_ANON_KEY`
   - `service_role` key → `SUPABASE_SERVICE_ROLE_KEY` (للخادم فقط — لا يوضع في أي كود عميل)
4. من **Authentication → URL Configuration** ضع رابط موقعك في Site URL و Redirect URLs.
5. التسجيل بتأكيد البريد مفعّل افتراضيًا (تحقق من بريدك بعد التسجيل).

## إعداد Gemini

1. احصل على مفتاح من [Google AI Studio](https://aistudio.google.com/apikey).
2. ضعه في `GEMINI_API_KEY` (متغير بيئة **خادم فقط**).
3. `GEMINI_MODEL` (اختياري) — الافتراضي `gemini-2.5-flash`.
4. بدون المفتاح: التطبيق يعمل كاملًا، وإنشاء البحث يعرض رسالة واضحة «الذكاء الاصطناعي غير مُفعّل».

## إعداد بوابة الدفع (اختياري حاليًا)

الوضع الافتراضي `PAYMENT_PROVIDER=null` — **لا توجد بوابة مفعّلة**، وواجهة الدفع تعرض بوضوح:
«الدفع يحتاج إعداد بيانات المزود» — ولا يُنشأ أي بحث مدفوع قبل دفع موثوق.

لتفعيل بوابة حقيقية لاحقًا:

1. نفّذ المزود في `api/_lib/payments/paymob.ts` (نموذج جاهز: واجهة `PaymentProvider`).
2. متغيرات البيئة: `PAYMENT_PROVIDER=paymob` + `PAYMENT_PROVIDER_SECRET` + `PAYMENT_WEBHOOK_SECRET`.
3. سجّل عنوان الـ Webhook لدى المزود: `https://YOUR-DOMAIN/api/payments/webhook`.
4. للتطوير فقط: `PAYMENT_PROVIDER=mock` (يسمح به خارج الإنتاج فقط) — يختبر دورة كاملة مع توقيع HMAC.

## النشر على Vercel

1. اربط المستودع `royalmohand44-arch/MR1_bakaloria`.
2. إعدادات المشروع: Framework = **Vite**، Build = `npm run build`، Output = `dist`.
3. أضف متغيرات البيئة (من Vercel → Settings → Environment Variables):

| المتغير | أين يُستخدم | ملاحظات |
|---|---|---|
| `VITE_SUPABASE_URL` | عميل + خادم | رابط المشروع |
| `VITE_SUPABASE_ANON_KEY` | عميل + خادم | مفتاح anon (عام بطبيعته) |
| `SUPABASE_SERVICE_ROLE_KEY` | **خادم فقط** | لا يظهر في أي ملف عميل |
| `GEMINI_API_KEY` | **خادم فقط** | من Google AI Studio |
| `GEMINI_MODEL` | خادم | مثل `gemini-2.5-flash` |
| `PAYMENT_PROVIDER` | خادم | `null` (افتراضي) / `paymob` / `mock` للتجربة |
| `PAYMENT_PROVIDER_SECRET` | **خادم فقط** | سر بوابة الدفع |
| `PAYMENT_WEBHOOK_SECRET` | **خادم فقط** | للتحقق من توقيع Webhook |
| `APP_URL` | خادم | مثل `https://your-app.vercel.app` |

4. اضبط Site URL في Supabase Auth على نطاق Vercel.
5. بعد النشر: جرّب `/api/health` — يعرض حالة الإعداد دون كشف أي أسرار.

## الأمان

- RLS على كل الجداول: الطالب يرى/يعدّل بياناته وأبحاثه فقط؛ المدفوعات قراءة فقط للطالب.
- مشغّلات قاعدة البيانات تمنع الطالب من تغيير دوره/تعليق حسابه، ومن تغيير حالة المشروع بعد الدفع.
- دفعة ناجحة واحدة فقط لكل بحث (قيد فريد جزئي) + idempotency key.
- التحقق من الملكية على كل نقطة API + تحديد معدّل الطلبات + حماية التكرار للإنشاء.
- مفاتيح الخدمة لا تدخل المتصفح أو المستودع — `.env.example` بدون أي أسرار حقيقية.
- كل العمليات الإدارية الحساسة تُسجَّل في `admin_audit_logs`.

## النسخ الاحتياطي

- Supabase: فعّل PITR/النسخ المجدول من Dashboard (خطة Pro) أو صدّر دوريًا عبر `pg_dump`.
- الملفات المولدة (PDF/DOCX) تُولَّد عند الطلب ولا تُخزَّن.
