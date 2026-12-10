import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { formatPrice } from "../lib/format";
import { Alert, Button, Card, Spinner } from "../components/ui";
import type { Subject } from "@shared/types";

const STEPS = [
  { icon: "📝", title: "أجب عن أسئلة مادتك", desc: "استبيان ثابت بنفس الأسئلة لكل الطلاب — يحفظ إجاباتك تلقائيًا." },
  { icon: "💳", title: "ادفع قيمة البحث", desc: "سعر واضح لكل مادة، والدفع يتم عبر بوابة موثوقة مع تحقق على الخادم." },
  { icon: "🤖", title: "أنشئ البحث بالذكاء الاصطناعي", desc: "Gemini يكتب مسودة تعكس إجاباتك الحقيقية، دون اختلاق مصادر أو أرقام." },
  { icon: "✏️", title: "راجع وعدّل وصدّر", desc: "محرر متكامل + تصدير PDF وDOCX بتنسيق عربي احترافي." },
];

const FAQ = [
  {
    q: "هل الخدمة تضمن درجات معيّنة أو قبول البحث؟",
    a: "لا. المنصة أداة مساعدة لإعداد مسودة بحث منظمة يراجعها الطالب ويعتمدها بنفسه. لا نقدم أي ضمان للدرجات أو قبول المدرسة.",
  },
  {
    q: "هل الأسئلة تتغير حسب إجاباتي؟",
    a: "لا. كل مادة لها استبيان ثابت محدد مسبقًا، وجميع الطلاب يرون الأسئلة نفسها بالترتيب والصياغة نفسيهما.",
  },
  {
    q: "هل يمكن للذكاء الاصطناعي أن يختلاق مراجع؟",
    a: "صممنا تعليمات الإنشاء لمنع اختلاق المصادر والأرقام، وإبراز التنبيهات للمعلومات التي تحتاج تحققًا. ومع ذلك يجب عليك دائمًا مراجعة المراجع والتأكد من صحتها قبل التسليم.",
  },
  {
    q: "ماذا لو لم تكن بوابة الدفع مفعّلة؟",
    a: "لن تتمكن من شراء بحث جديد، ولن يُنشأ أي بحث مدفوع قبل التحقق الفعلي من نجاح الدفع على الخادم. سنعرض لك رسالة واضحة بدل أي إيهام بالدفع.",
  },
  {
    q: "هل بياناتي ومعلوماتي آمنة؟",
    a: "كل طالب يرى بياناته وأبحاثه فقط. العمليات الحساسة (الدفع والإنشاء) تتم على الخادم مع حماية على مستوى قاعدة البيانات (RLS).",
  },
];

export default function Landing() {
  const [subjects, setSubjects] = useState<Subject[] | null>(null);
  const [pricingNote, setPricingNote] = useState("");

  useEffect(() => {
    api<{ subjects: Subject[] }>("/api/subjects")
      .then((d) => setSubjects(d.subjects))
      .catch((e) => {
        setSubjects([]);
        setPricingNote(
          `تعذر تحميل الأسعار (${e instanceof Error ? e.message : "خطأ غير معروف"}) — تُعرض الأسعار الفعلية عند تفعيل الخادم وقاعدة البيانات.`,
        );
      });
  }, []);

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(60%_60%_at_70%_20%,rgba(30,162,108,.18),transparent)]" />
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 lg:grid-cols-2 lg:py-24">
          <div className="animate-fadeUp">
            <span className="chip bg-brand-100 text-brand-800 dark:bg-brand-900/60 dark:text-brand-200">
              🎓 مخصص لطلاب تانية بكالوريا
            </span>
            <h1 className="mt-4 font-display text-3xl font-extrabold leading-[1.4] sm:text-5xl">
              مشروع بحثك جاهز للعمل عليه
              <span className="text-brand-700"> بذكاء وتنظيم</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">
              MR1 Research Studio يساعدك على تحويل إجاباتك إلى مسودة بحث منظمة بأربعة مواد،
              بأسئلة ثابتة ومراجعة كاملة منك قبل التسليم — تصدير PDF وDOCX بضغطة واحدة.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/signup" className="btn-primary px-7 py-3 text-base">ابدأ الآن مجانًا</Link>
              <Link to="/login" className="btn-ghost px-7 py-3 text-base">لدي حساب</Link>
            </div>
            <p className="mt-4 text-xs text-muted">
              ⚠️ لا نضمن درجات أو قبول البحث — النتيجة تعتمد على مراجعتك وجهدك.
            </p>
          </div>
          <div className="relative">
            <div className="card p-6">
              <div className="mb-4 flex items-center gap-3">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-700 text-xl text-gold-300">MR1</span>
                <div>
                  <p className="font-display font-extrabold">مسودة بحث منظمة</p>
                  <p className="text-xs text-muted">مقدمة • أهداف • محاور • نتائج • توصيات • مراجع</p>
                </div>
              </div>
              <div className="space-y-3">
                {[
                  ["✅ أسئلة ثابتة لكل مادة", 92],
                  ["✅ محتوى يعكس إجاباتك", 85],
                  ["✅ تنبيهات مراجعة المصادر", 78],
                  ["✅ تصدير PDF / DOCX", 100],
                ].map(([label, w]) => (
                  <div key={label as string}>
                    <div className="mb-1 flex justify-between text-xs font-bold">
                      <span>{label as string}</span>
                    </div>
                    <div className="h-2 rounded-full bg-line">
                      <div className="h-full rounded-full bg-brand-600" style={{ width: `${w as number}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="absolute -bottom-5 -right-4 rounded-2xl border border-line bg-panel px-4 py-3 shadow-card">
              <p className="text-xs font-bold text-muted">مواد معتمدة</p>
              <p className="font-display text-xl font-extrabold text-brand-700">4</p>
            </div>
          </div>
        </div>
      </section>

      {/* كيف تعمل */}
      <section id="how" className="border-y border-line bg-panel py-16">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="section-title text-center">كيف تعمل المنصة؟</h2>
          <p className="mx-auto mt-3 max-w-2xl text-center text-muted">
            أربع خطوات واضحة من الإجابة حتى التسليم — وأنت المسؤول الأخير عن مراجعة البحث.
          </p>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => (
              <Card key={s.title} className="animate-fadeUp">
                <div className="mb-3 flex items-center gap-3">
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-xl dark:bg-brand-900/40">{s.icon}</span>
                  <span className="chip bg-gold-300/40 text-gold-600">خطوة {i + 1}</span>
                </div>
                <h3 className="font-display font-extrabold">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{s.desc}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* المواد */}
      <section id="subjects" className="py-16">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="section-title text-center">المواد المتاحة</h2>
          <p className="mx-auto mt-3 max-w-2xl text-center text-muted">
            أربع مواد فقط، كل مادة باستبيان خاص ومعتمد وبقالب بحث يناسب طبيعتها.
          </p>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { slug: "arabic", icon: "📖", name: "اللغة العربية", desc: "بحث عربي منظم يعتمد على بناء الحجة والأدلة والأسلوب الواضح." },
              { slug: "english", icon: "🌍", name: "اللغة الإنجليزية", desc: "A structured research paper in English, built from your own answers." },
              { slug: "history", icon: "🏛️", name: "التاريخ", desc: "تحليل تاريخي يميّز الحقائق عن الآراء ويوضح الأسباب والنتائج والدروس." },
              { slug: "programming", icon: "💻", name: "البرمجة", desc: "بحث يشرح فكرة مشروع برمجي ومشكلته وحله ونتائجه المتوقعة بصدق." },
            ].map((s) => {
              const subject = subjects?.find((x) => x.slug === s.slug);
              return (
                <Card key={s.slug} className="transition hover:-translate-y-1 hover:shadow-lg">
                  <div className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-2xl dark:bg-brand-900/40">{s.icon}</div>
                  <h3 className="font-display text-lg font-extrabold">{s.name}</h3>
                  <p className="mt-2 min-h-[66px] text-sm leading-relaxed text-muted">{s.desc}</p>
                  <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
                    <span className="font-display font-extrabold text-brand-700">
                      {subject ? formatPrice(subject.price, subject.currency) : <span className="text-muted">—</span>}
                    </span>
                    <Link to="/signup" className="text-sm font-bold text-brand-700 hover:underline">ابدأ ←</Link>
                  </div>
                </Card>
              );
            })}
          </div>
          {!subjects && (
            <div className="mt-6">
              <Spinner label="جارٍ تحميل الأسعار..." />
            </div>
          )}
          {pricingNote && (
            <div className="mx-auto mt-6 max-w-xl">
              <Alert kind="warn">{pricingNote}</Alert>
            </div>
          )}
        </div>
      </section>

      {/* الأسعار */}
      <section id="pricing" className="border-y border-line bg-panel py-16">
        <div className="mx-auto max-w-4xl px-4 text-center">
          <h2 className="section-title">الأسعار</h2>
          <p className="mx-auto mt-3 max-w-2xl text-muted">
            الدفع مقابل إنشاء بحث واحد — بدون اشتراكات شهرية. السعر يُحدَّد لكل مادة ويُدار من لوحة الإدارة.
          </p>
          <div className="mt-8">
            <Alert kind="info">
              💡 السعر يشمل: الاستبيان الثابت + إنشاء مسودة البحث + المحرر + تصدير PDF وDOCX + حفظ أبحاثك.
              الأسعار المعروضة في صفحة المواد هي الأسعار الحالية القابلة للتعديل من الإدارة.
            </Alert>
          </div>
          <div className="mt-8 flex justify-center">
            <Link to="/signup" className="btn-gold px-8 py-3 text-base">أنشئ حسابك وابدأ</Link>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="py-16">
        <div className="mx-auto max-w-3xl px-4">
          <h2 className="section-title text-center">الأسئلة الشائعة</h2>
          <div className="mt-8 space-y-4">
            {FAQ.map((f) => (
              <Card key={f.q}>
                <h3 className="font-display font-extrabold">{f.q}</h3>
                <p className="mt-2 leading-relaxed text-muted">{f.a}</p>
              </Card>
            ))}
          </div>
          <div className="mt-10 text-center">
            <Link to="/signup" className="btn-primary px-8 py-3 text-base">جاهز؟ أنشئ حسابك</Link>
          </div>
        </div>
      </section>
    </>
  );
}
