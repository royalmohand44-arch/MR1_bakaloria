import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, apiDownload, ApiClientError } from "../lib/api";
import { TRANSFER_NUMBER, whatsappLink } from "../lib/contact";
import { formatDateTime, formatPrice, uid } from "../lib/format";
import { Alert, Button, Card, Input, Modal, Select, Spinner, StatusBadge, Textarea } from "../components/ui";
import type { EditorBlock, ResearchContent, ResearchSection, Subject } from "@shared/types";

interface ProjectFull {
  id: string;
  title: string;
  status: string;
  answers: Record<string, string | string[]>;
  answers_complete: boolean;
  generated_content: ResearchContent | null;
  generation_error: string | null;
  created_at: string;
  updated_at: string;
}

type Tab = "answers" | "payment" | "editor" | "export";

export default function ProjectEditor() {
  const { id } = useParams();
  const nav = useNavigate();
  const [project, setProject] = useState<ProjectFull | null>(null);
  const [subject, setSubject] = useState<Subject | null>(null);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [tab, setTab] = useState<Tab>("answers");
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const d = await api<{ project: ProjectFull; subject: Subject }>(`/api/projects/${id}`);
      setProject(d.project);
      setSubject(d.subject);
      setError("");
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : "تعذر تحميل المشروع.");
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  // متابعة حالة الإنشاء والدفع
  useEffect(() => {
    if (!project) return;
    if (project.status === "generating" || project.status === "awaiting_payment") {
      const t = window.setInterval(() => void load(), 4000);
      return () => window.clearInterval(t);
    }
  }, [project?.status, load]);

  if (!project && !error) return <Spinner label="جارٍ تحميل المشروع..." />;
  if (!project) {
    return (
      <div className="mx-auto max-w-xl py-16 space-y-4">
        <Alert kind="error">{error}</Alert>
        <Link to="/app/projects" className="btn-ghost">العودة لأبحاثي</Link>
      </div>
    );
  }

  const tabs: Array<[Tab, string]> = [
    ["answers", "الإجابات"],
    ["payment", "الدفع"],
    ["editor", "المحرر"],
    ["export", "التصدير"],
  ];

  return (
    <div className="space-y-6 animate-fadeUp">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-bold text-brand-700">{subject?.name}</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold">{project.title || "مشروع بحثي"}</h1>
          <div className="mt-2 flex items-center gap-3">
            <StatusBadge status={project.status} />
            <span className="text-xs text-muted">آخر تحديث: {formatDateTime(project.updated_at)}</span>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" onClick={() => void load()}>تحديث</Button>
          <Link to="/app/projects" className="btn-ghost">← أبحاثي</Link>
        </div>
      </div>

      {error && <Alert kind="error">{error}</Alert>}
      {info && <Alert kind="success">{info}</Alert>}
      {project.status === "failed" && project.generation_error && (
        <Alert kind="error">فشل إنشاء البحث: {project.generation_error} — يمكنك إعادة المحاولة من تبويب المحرر.</Alert>
      )}
      {project.status === "generating" && (
        <Alert kind="info">🤖 جارٍ إنشاء البحث الآن... قد يستغرق دقيقة أو دقيقتين. تُحدَّح الصفحة تلقائيًا.</Alert>
      )}

      <div className="flex gap-2 overflow-x-auto rounded-2xl border border-line bg-panel p-1.5">
        {tabs.map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`whitespace-nowrap rounded-xl px-4 py-2 text-sm font-bold transition ${
              tab === key ? "bg-brand-700 text-white" : "text-muted hover:bg-line/50"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "answers" && <AnswersTab project={project} subject={subject} />}
      {tab === "payment" && (
        <PaymentTab
          project={project}
          subject={subject}
          busy={busy}
          setBusy={setBusy}
          setError={setError}
          setInfo={setInfo}
          reload={load}
        />
      )}
      {tab === "editor" && (
        <EditorTab project={project} busy={busy} setBusy={setBusy} setError={setError} setInfo={setInfo} reload={load} />
      )}
      {tab === "export" && <ExportTab project={project} setError={setError} />}
    </div>
  );
}

/* ---------------- الإجابات ---------------- */
function AnswersTab({ project, subject }: { project: ProjectFull; subject: Subject | null }) {
  const entries = Object.entries(project.answers);
  return (
    <Card className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-lg font-extrabold">إجابات الاستبيان</h2>
        {project.status === "draft" || project.status === "awaiting_payment" ? (
          <Link to={`/app/questionnaire/${subject?.slug}?project=${project.id}`} className="btn-ghost">
            تعديل الإجابات
          </Link>
        ) : (
          <span className="text-xs text-muted">مقفلة بعد الدفع</span>
        )}
      </div>
      {!entries.length ? (
        <Alert kind="warn">لم تُسجَّل إجابات بعد.</Alert>
      ) : (
        <div className="space-y-3">
          {entries.map(([code, val]) => (
            <div key={code} className="rounded-xl border border-line p-3">
              <p className="text-xs font-bold text-muted">({code})</p>
              <p className="mt-1 whitespace-pre-wrap leading-relaxed">
                {Array.isArray(val) ? val.join("، ") : val || "—"}
              </p>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

/* ---------------- الدفع والتفعيل بالكود ---------------- */
function PaymentTab({
  project,
  subject,
  busy,
  setBusy,
  setError,
  setInfo,
  reload,
}: {
  project: ProjectFull;
  subject: Subject | null;
  busy: string | null;
  setBusy: (s: string | null) => void;
  setError: (s: string) => void;
  setInfo: (s: string) => void;
  reload: () => Promise<void>;
}) {
  const [code, setCode] = useState("");
  const [credits, setCredits] = useState<number | null>(null);

  const loadCredits = useCallback(() => {
    api<{ remaining: number }>("/api/codes/credits")
      .then((d) => setCredits(d.remaining))
      .catch(() => setCredits(0));
  }, []);

  useEffect(() => {
    loadCredits();
  }, [loadCredits, project.status]);

  const redeemCode = async () => {
    setError("");
    setInfo("");
    if (!code.trim()) {
      setError("أدخل كود التفعيل أولًا.");
      return;
    }
    setBusy("redeem");
    try {
      const d = await api<{ activated: boolean; granted: number; kind: string }>("/api/codes/redeem", {
        method: "POST",
        body: { code: code.trim(), project_id: project.id },
      });
      setInfo(d.activated ? "تم تفعيل البحث بنجاح — يمكنك الإنشاء الآن." : "تمت إضافة الكود إلى رصيدك.");
      setCode("");
      await reload();
      loadCredits();
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : "تعذر تفعيل الكود.");
    } finally {
      setBusy(null);
    }
  };

  const useCredit = async () => {
    setError("");
    setInfo("");
    setBusy("credit");
    try {
      await api(`/api/projects/${project.id}/activate`, { method: "POST", body: {} });
      setInfo("تم تفعيل البحث بنجاح — يمكنك الإنشاء الآن.");
      await reload();
      loadCredits();
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : "تعذر التفعيل.");
    } finally {
      setBusy(null);
    }
  };

  const paid = project.status === "paid" || project.status === "generating" || project.status === "generated";

  return (
    <Card className="space-y-5">
      <h2 className="font-display text-lg font-extrabold">الدفع والتفعيل</h2>
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-surface p-4">
        <div>
          <p className="text-sm text-muted">سعر البحث — {subject?.name}</p>
          <p className="font-display text-2xl font-extrabold text-brand-700">
            {subject ? formatPrice(subject.price, subject.currency) : "—"}
          </p>
        </div>
        <StatusBadge status={paid ? "paid" : project.status === "awaiting_payment" ? "pending" : "draft"} kind="payment" />
      </div>

      {!project.answers_complete && (
        <Alert kind="warn">أكمل الاستبيان أولًا من تبويب الإجابات قبل التفعيل.</Alert>
      )}

      <div className="rounded-2xl border border-line bg-surface p-4">
        <p className="font-display font-extrabold">💳 طريقة الدفع</p>
        <ol className="mt-2 list-decimal space-y-1 pr-5 text-sm leading-relaxed text-muted">
          <li>حوّل المبلغ على رقم التحويل: <b className="text-ink">{TRANSFER_NUMBER}</b></li>
          <li>تواصل عبر واتساب لاستلام كود التفعيل</li>
          <li>أدخل الكود هنا — ويُفعَّل البحث فورًا</li>
        </ol>
        <a
          href={whatsappLink("مرحبًا، عايز أدفع واستلم كود التفعيل.")}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-ghost mt-3 inline-flex items-center gap-2"
        >
          💬 تواصل واتساب
        </a>
      </div>

      {!paid && project.answers_complete && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-[220px] flex-1">
              <Input label="كود التفعيل" value={code} onChange={(e) => setCode(e.target.value)} placeholder="MR1-XXXXXXXXXX" />
            </div>
            <Button onClick={() => void redeemCode()} loading={busy === "redeem"}>تفعيل الكود</Button>
          </div>
          {(credits ?? 0) > 0 && (
            <Button variant="ghost" onClick={() => void useCredit()} loading={busy === "credit"}>
              استخدام رصيدي ({credits} متاح)
            </Button>
          )}
        </div>
      )}

      {paid && (
        <Link to="#editor" onClick={() => setInfo("انتقل إلى تبويب المحرر لإنشاء/تعديل البحث.")} className="btn-ghost">
          انتقل للإنشاء والتحرير ←
        </Link>
      )}

      <p className="text-xs leading-relaxed text-muted">
        لا يُفعَّل أي بحث إلا بكود تفعيل صالح صادر من الإدارة بعد التحويل. لا نخزين أي بيانات بطاقات بنكية.
      </p>
    </Card>
  );
}

/* ---------------- المحرر ---------------- */
function EditorTab({
  project,
  busy,
  setBusy,
  setError,
  setInfo,
  reload,
}: {
  project: ProjectFull;
  busy: string | null;
  setBusy: (s: string | null) => void;
  setError: (s: string) => void;
  setInfo: (s: string) => void;
  reload: () => Promise<void>;
}) {
  const [content, setContent] = useState<ResearchContent | null>(project.generated_content);
  const [title, setTitle] = useState(project.title);
  const [revisions, setRevisions] = useState<Array<{ id: string; label: string | null; created_at: string }>>([]);
  const [showRevisions, setShowRevisions] = useState(false);
  const [dirty, setDirty] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(() => setContent(project.generated_content), [project.generated_content]);

  const loadRevisions = async () => {
    try {
      const d = await api<{ revisions: Array<{ id: string; label: string | null; created_at: string }> }>(
        `/api/projects/${project.id}/revisions`,
      );
      setRevisions(d.revisions);
    } catch {
      /* تجاهل */
    }
  };

  const persist = useCallback(
    async (next: ResearchContent | null, nextTitle?: string) => {
      setBusy("save");
      try {
        const body: Record<string, unknown> = {};
        if (nextTitle !== undefined) body.title = nextTitle;
        if (next) body.generated_content = next;
        await api(`/api/projects/${project.id}`, { method: "PATCH", body });
        setDirty(false);
        setInfo("تم الحفظ.");
      } catch (e) {
        setError(e instanceof ApiClientError ? e.message : "تعذر الحفظ.");
      } finally {
        setBusy(null);
      }
    },
    [project.id, setBusy, setError, setInfo],
  );

  const scheduleSave = (next: ResearchContent | null, nextTitle?: string) => {
    setContent(next);
    if (nextTitle !== undefined) setTitle(nextTitle);
    setDirty(true);
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void persist(next, nextTitle), 1500);
  };

  const generate = async (regenerate = false) => {
    setError("");
    setInfo("");
    setBusy("generate");
    try {
      await api(`/api/projects/${project.id}/generate`, { method: "POST", body: { regenerate } });
      setInfo("تم إنشاء البحث بنجاح! راجعه وعدّله قبل التصدير.");
      await reload();
      await loadRevisions();
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : "تعذر إنشاء البحث.");
    } finally {
      setBusy(null);
    }
  };

  const canGenerate = project.status === "paid" || project.status === "failed" || project.status === "generated";
  const isEn = content?.language === "en";

  return (
    <div className="space-y-5">
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg font-extrabold">
            {content ? "محرر البحث" : "إنشاء البحث"}
          </h2>
          <div className="flex flex-wrap gap-2">
            {!content && (
              <Button onClick={() => void generate(false)} loading={busy === "generate"} disabled={!canGenerate}>
                🤖 إنشاء البحث الآن
              </Button>
            )}
            {content && (
              <>
                <Button onClick={() => void persist(content, title)} loading={busy === "save"} disabled={!dirty}>
                  حفظ
                </Button>
                <Button variant="ghost" onClick={() => void generate(true)} loading={busy === "generate"}>
                  إعادة الإنشاء (مع حفظ نسخة)
                </Button>
                <Button variant="ghost" onClick={() => { setShowRevisions(true); void loadRevisions(); }}>
                  النسخ السابقة
                </Button>
              </>
            )}
          </div>
        </div>

        {!content && (
          <Alert kind={canGenerate ? "info" : "warn"}>
            {canGenerate
              ? "اضغط «إنشاء البحث الآن» ليكتب Gemini مسودة تعكس إجاباتك. يمكنك بعدها التعديل الحر في كل قسم."
              : "يجب إتمام الدفع والتحقق من نجاحه قبل إنشاء البحث."}
          </Alert>
        )}

        {content && (
          <>
            <Input
              label="عنوان البحث"
              value={title}
              onChange={(e) => scheduleSave(content, e.target.value)}
            />
            {content.disclaimers.length > 0 && (
              <Alert kind="warn">
                <strong>تنبيهات المراجعة:</strong>
                <ul className="mt-1 list-disc pr-5">
                  {content.disclaimers.map((d, i) => (
                    <li key={i}>{d}</li>
                  ))}
                </ul>
              </Alert>
            )}
          </>
        )}
      </Card>

      {content && (
        <div className="space-y-4">
          {content.sections.map((section, si) => (
            <Card key={section.id}>
              <div className="mb-3 flex items-center gap-2">
                <input
                  className="input font-display font-extrabold"
                  value={section.title}
                  onChange={(e) => {
                    const next = structuredClone(content);
                    next.sections[si].title = e.target.value;
                    scheduleSave(next);
                  }}
                />
                <Button
                  variant="danger"
                  title="حذف القسم"
                  onClick={() => {
                    if (!confirm("حذف هذا القسم نهائيًا؟")) return;
                    const next = structuredClone(content);
                    next.sections.splice(si, 1);
                    scheduleSave(next);
                  }}
                >
                  🗑
                </Button>
              </div>

              <div className="space-y-3">
                {section.blocks.map((block, bi) => (
                  <BlockEditor
                    key={block.id}
                    block={block}
                    isEn={isEn}
                    onChange={(b) => {
                      const next = structuredClone(content);
                      next.sections[si].blocks[bi] = b;
                      scheduleSave(next);
                    }}
                    onDelete={() => {
                      const next = structuredClone(content);
                      next.sections[si].blocks.splice(bi, 1);
                      scheduleSave(next);
                    }}
                  />
                ))}
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  variant="ghost"
                  onClick={() => {
                    const next = structuredClone(content);
                    next.sections[si].blocks.push({ id: uid("b"), type: "paragraph", text: "" });
                    scheduleSave(next);
                  }}
                >
                  + فقرة
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    const next = structuredClone(content);
                    next.sections[si].blocks.push({ id: uid("b"), type: "heading", text: "عنوان فرعي" });
                    scheduleSave(next);
                  }}
                >
                  + عنوان فرعي
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    const next = structuredClone(content);
                    next.sections[si].blocks.push({ id: uid("b"), type: "bullets", text: "", items: ["نقطة جديدة"] });
                    scheduleSave(next);
                  }}
                >
                  + قائمة نقطية
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    const next = structuredClone(content);
                    next.sections[si].blocks.push({ id: uid("b"), type: "numbered", text: "", items: ["عنصر جديد"] });
                    scheduleSave(next);
                  }}
                >
                  + قائمة رقمية
                </Button>
              </div>
            </Card>
          ))}

          <Button
            variant="ghost"
            onClick={() => {
              const next = structuredClone(content);
              next.sections.push({ id: uid("s"), title: "قسم جديد", blocks: [{ id: uid("b"), type: "paragraph", text: "" }] });
              scheduleSave(next);
            }}
          >
            + إضافة قسم جديد
          </Button>

          <Card>
            <h3 className="mb-3 font-display font-extrabold">المراجع</h3>
            <Textarea
              value={content.references.join("\n")}
              onChange={(e) => {
                const next = structuredClone(content);
                next.references = e.target.value.split("\n").filter((x) => x.trim());
                scheduleSave(next);
              }}
              hint="مرجع في كل سطر. تأكد من صحة كل مرجع قبل التسليم — ما لم تتحقق منه ضعه تحت «مراجع مقترحة»."
              rows={6}
            />
          </Card>

          <Card>
            <h3 className="mb-3 font-display font-extrabold">ملاحظات داخلية</h3>
            <Textarea
              value={content.notes}
              onChange={(e) => {
                const next = structuredClone(content);
                next.notes = e.target.value;
                scheduleSave(next);
              }}
              rows={3}
            />
          </Card>
        </div>
      )}

      <Modal open={showRevisions} onClose={() => setShowRevisions(false)} title="النسخ السابقة">
        {!revisions.length ? (
          <p className="muted">لا توجد نسخ محفوظة بعد.</p>
        ) : (
          <div className="space-y-2">
            {revisions.map((r) => (
              <div key={r.id} className="flex items-center justify-between rounded-xl border border-line p-3">
                <div>
                  <p className="text-sm font-bold">{r.label ?? "نسخة"}</p>
                  <p className="text-xs text-muted">{formatDateTime(r.created_at)}</p>
                </div>
                <Button
                  variant="ghost"
                  onClick={async () => {
                    if (!confirm("استعادة هذه النسخة؟ سيتم حفظ نسخة أمان من وضعك الحالي.")) return;
                    try {
                      await api(`/api/projects/${project.id}/revisions`, {
                        method: "POST",
                        body: { action: "restore", revision_id: r.id },
                      });
                      setShowRevisions(false);
                      await reload();
                      setInfo("تمت استعادة النسخة.");
                    } catch (e) {
                      setError(e instanceof ApiClientError ? e.message : "تعذر الاستعادة.");
                    }
                  }}
                >
                  استعادة
                </Button>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}

function BlockEditor({
  block,
  isEn,
  onChange,
  onDelete,
}: {
  block: EditorBlock;
  isEn: boolean;
  onChange: (b: EditorBlock) => void;
  onDelete: () => void;
}) {
  return (
    <div className={`rounded-xl border border-line p-3 ${block.type === "quote" ? "border-r-4 border-r-brand-600" : ""}`}>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <Select
          value={block.type}
          onChange={(e) => onChange({ ...block, type: e.target.value as EditorBlock["type"] })}
        >
          <option value="paragraph">فقرة</option>
          <option value="heading">عنوان فرعي</option>
          <option value="bullets">قائمة نقطية</option>
          <option value="numbered">قائمة رقمية</option>
          <option value="quote">اقتباس</option>
        </Select>
        <Select
          value={block.align ?? (isEn ? "left" : "right")}
          onChange={(e) => onChange({ ...block, align: e.target.value as EditorBlock["align"] })}
        >
          <option value="right">محاذاة يمين</option>
          <option value="center">توسيط</option>
          <option value="left">محاذاة يسار</option>
          <option value="justify">ضبط</option>
        </Select>
        <Select
          value={block.dir ?? (isEn ? "en" : "ar")}
          onChange={(e) => onChange({ ...block, dir: e.target.value as EditorBlock["dir"] })}
        >
          <option value="ar">اتجاه عربي RTL</option>
          <option value="en">اتجاه إنجليزي LTR</option>
        </Select>
        <div className="flex-1" />
        <Button variant="danger" onClick={onDelete} title="حذف">✕</Button>
      </div>
      {block.type === "bullets" || block.type === "numbered" ? (
        <Textarea
          value={(block.items ?? []).join("\n")}
          onChange={(e) => onChange({ ...block, items: e.target.value.split("\n") })}
          hint="عنصر واحد في كل سطر."
          rows={4}
        />
      ) : (
        <Textarea
          value={block.text}
          onChange={(e) => onChange({ ...block, text: e.target.value })}
          rows={block.type === "heading" ? 2 : 4}
        />
      )}
    </div>
  );
}

/* ---------------- التصدير ---------------- */
function ExportTab({ project, setError }: { project: ProjectFull; setError: (s: string) => void }) {
  const [busy, setBusy] = useState<string | null>(null);

  const download = async (format: "pdf" | "docx") => {
    setBusy(format);
    setError("");
    try {
      await apiDownload(`/api/projects/${project.id}/export?format=${format}`, `MR1-${project.title || "research"}.${format}`);
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : "تعذر التصدير.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card className="space-y-5">
      <h2 className="font-display text-lg font-extrabold">تصدير الملفات</h2>
      {!project.generated_content ? (
        <Alert kind="warn">أنشئ البحث أولًا من تبويب المحرر قبل التصدير.</Alert>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-line p-5 text-center">
              <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-red-50 text-2xl dark:bg-red-950/50">📄</div>
              <h3 className="font-display font-extrabold">PDF</h3>
              <p className="mt-1 text-xs text-muted">صفحة غلاف + ترقيم صفحات + دعم كامل للعربية</p>
              <Button className="mt-4 w-full" loading={busy === "pdf"} onClick={() => void download("pdf")}>
                تنزيل PDF
              </Button>
            </div>
            <div className="rounded-2xl border border-line p-5 text-center">
              <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-blue-50 text-2xl dark:bg-blue-950/50">📝</div>
              <h3 className="font-display font-extrabold">DOCX</h3>
              <p className="mt-1 text-xs text-muted">قابل للتعديل في Word مع الحفاظ على التنسيق واتجاه النص</p>
              <Button className="mt-4 w-full" loading={busy === "docx"} onClick={() => void download("docx")}>
                تنزيل DOCX
              </Button>
            </div>
          </div>
          <Alert kind="info">
            💡 قبل التسليم النهائي: راجع المراجع، وتأكد من صحة المعلومات، وأضف اسم مدرستك من إعدادات الملف عند الطباعة.
          </Alert>
        </>
      )}
    </Card>
  );
}
