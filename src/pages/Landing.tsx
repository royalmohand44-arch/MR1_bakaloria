import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { formatPrice } from "../lib/format";
import { Alert, Button, Card, Spinner } from "../components/ui";
import { whatsappLink } from "../lib/contact";
import type { Subject } from "@shared/types";

const FAQ = [
  {
    q: "هل الخدمة تضمن درجات معيّنة أو قبول البحث؟",
    a: "لا. لا نقدم أي ضمان للدرجات أو قبول المدرسة.",
  },
  {
    q: "ما المواد المتاحة؟",
    a: "أربعة مواد فقط: اللغة العربية، اللغة الإنجليزية، التاريخ، والبرمجة.",
  },
  {
    q: "هل بياناتي ومعلوماتي آمنة؟",
    a: "لا يستطيع أي شخص آخر الاطلاع على بياناتك أو أعمالك.",
  },
  {
    q: "كيف أدفع؟",
    a: "حوّل المبلغ على رقم التحويل 01013409819 ثم تواصل معنا عبر واتساب على 01228387319 لاستلام كود التفعيل.",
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
        setPricingNote("تعذر تحميل الأسعار حاليًا.");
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
              منصة MR1 المتخصصة لطلاب تانية بكالوريا — أربعة مواد فقط بأسعار واضحة.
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
                  <p className="font-display font-extrabold">تانية باكالوريا</p>
                  <p className="text-xs text-muted">أربعة مواد معتمدة</p>
                </div>
              </div>
              <ul className="space-y-2 text-sm font-bold">
                {["📖 اللغة العربية", "🌍 اللغة الإنجليزية", "🏛️ التاريخ", "💻 البرمجة"].map((n) => (
                  <li key={n} className="flex items-center gap-2 rounded-xl border border-line px-3 py-2">{n}</li>
                ))}
              </ul>
            </div>
            <div className="absolute -bottom-5 -right-4 rounded-2xl border border-line bg-panel px-4 py-3 shadow-card">
              <p className="text-xs font-bold text-muted">مواد معتمدة</p>
              <p className="font-display text-xl font-extrabold text-brand-700">4</p>
            </div>
          </div>
        </div>
      </section>

      {/* المواد */}
      <section id="subjects" className="py-16">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="section-title text-center">المواد المتاحة</h2>
          <p className="mx-auto mt-3 max-w-2xl text-center text-muted">
            أربعة مواد فقط بأسعار واضحة.
          </p>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { slug: "arabic", icon: "📖", name: "اللغة العربية", desc: "مشروع بحث مادة اللغة العربية." },
              { slug: "english", icon: "🌍", name: "اللغة الإنجليزية", desc: "مشروع بحث مادة اللغة الإنجليزية." },
              { slug: "history", icon: "🏛️", name: "التاريخ", desc: "مشروع بحث مادة التاريخ." },
              { slug: "programming", icon: "💻", name: "البرمجة", desc: "مشروع بحث مادة البرمجة." },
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
            سعر واضح لكل مادة — بدون اشتراكات شهرية.
          </p>
          <div className="mx-auto mt-8 grid max-w-2xl gap-4 sm:grid-cols-2">
            <Card>
              <p className="text-sm font-bold text-muted">المادة الواحدة</p>
              <p className="mt-2 font-display text-3xl font-extrabold text-brand-700">٥٠ ج.م</p>
              <p className="mt-2 text-xs text-muted">أي مادة من المواد الأربع</p>
            </Card>
            <Card className="border-2 border-gold-300">
              <span className="chip bg-gold-300/40 text-gold-600">عرض خاص</span>
              <p className="mt-2 text-sm font-bold text-muted">المواد الأربعة معًا</p>
              <p className="mt-2 font-display text-3xl font-extrabold text-brand-700">١٤٩ ج.م</p>
              <p className="mt-2 text-xs text-muted">بدل ٢٠٠ ج.م</p>
            </Card>
          </div>
          <div className="mx-auto mt-8 max-w-2xl rounded-2xl border border-line bg-surface p-5 text-right">
            <p className="font-display font-extrabold">💳 طريقة الدفع</p>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              حوّل المبلغ على رقم التحويل: <b className="text-ink">01013409819</b> — ثم تواصل عبر واتساب
              على <b className="text-ink">01228387319</b> لاستلام كود التفعيل.
            </p>
            <a
              href={whatsappLink("مرحبًا، عايز أدفع واستلم كود التفعيل.")}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-primary mt-4 inline-flex items-center gap-2"
            >
              تواصل واتساب لاستلام الكود
            </a>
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
