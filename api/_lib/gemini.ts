import { getEnv, missingAiSetup } from "./env.js";
import { ApiError } from "./http.js";
import type { Answers, Lang, QuestionnaireQuestion, ResearchContent } from "../../shared/types.js";

export interface GenerateInput {
  subjectName: string;
  language: Lang;
  title: string;
  questions: QuestionnaireQuestion[];
  answers: Answers;
}

/** يبني تعليمات النظام وفق معايير الجودة المطلوبة — قابلة للاختبار */
export function buildPrompt(input: GenerateInput): { system: string; user: string } {
  const langName = input.language === "en" ? "English" : "العربية الفصحى";
  const answersLines = input.questions
    .map((q) => {
      const a = input.answers[q.code];
      const val = Array.isArray(a) ? a.join("، ") : a || "(بدون إجابة)";
      return `- ${q.question_text}\n  إجابة الطالب: ${val}`;
    })
    .join("\n");

  const system = [
    `أنت مساعد أكاديمي متخصص في إعداد مشروعات البحث لطلاب تانية بكالوريا (الثانوية العامة).`,
    `مهمتك: كتابة بحث مدرسي منظم باللغة ${langName} يعكس إجابات الطالب الحقيقية ووجهة نظره، ولا يتجاوزها.`,
    ``,
    `قواعد جودة إلزامية:`,
    `1. لا تخترع مصادر أو كتبًا أو مؤلفين أو روابط. المراجع المذكورة يجب أن تكون معلومات عامة معروفة فقط، وما لم تكن متأكدًا منه ضعه في قائمة "مراجع مقترحة تحتاج تحققًا".`,
    `2. لا تخترع أرقامًا أو إحصائيات أو دراسات أو نسبًا مئوية.`,
    `3. لا تحوّل رأي الطالب إلى حقيقة علمية — صِغه بوضوح كوجهة نظر (مثل: "يرى الطالب"، "من وجهة نظر كاتب البحث").`,
    `4. لا تنسب للطالب تجارب أو أنشطة أو تطبيقات لم يذكر أنه نفذها فعلاً.`,
    `5. لا تكرر الفقرات لزيادة الحجم. لا لغة معقدة دون داعٍ. مستوى الطالب: ثانوي.`,
    `6. حافظ على المعنى الحقيقي لإجابات الطالب ولا تضف أفكارًا مخالفة لها.`,
    `7. أشر إلى أي معلومة تحتاج تحققًا بعبارة قصيرة بين قوسين مثل: (يحتاج إلى التحقق من مصدر موثوق).`,
    `8. افصل المراجع المؤكدة عن المقترحة بوضوح.`,
    `9. المحتوى مترابط: كل قسم يبني على ما قبله.`,
    ``,
    `أعد الناتج بصيغة JSON فقط بالبنية التالية تمامًا:`,
    `{"title": string, "language": "${input.language}", "sections": [{"id": string, "title": string, "blocks": [{"id": string, "type": "heading"|"paragraph"|"bullets"|"numbered"|"quote", "text": string, "items": string[] | omitted}]}], "references": string[], "notes": string, "disclaimers": string[]}`,
    `الأقسام المطلوبة بالترتيب: مقدمة، أهداف البحث، أهمية الموضوع، محاور البحث، المناقشة والتحليل، النتائج، التوصيات/المقترحات، الخاتمة.`,
    `اجعل "notes" فقرة قصيرة توضح للطالب ضرورة مراجعة البحث وتعديل ما يلزم قبل تسليمه.`,
    `اجعل "disclaimers" تحتوي على تنبيهين على الأقل: (1) المراجع تحتاج تحققًا قبل التسليم، (2) الآراء المذكورة هي آراء الطالب.`,
  ].join("\n");

  const user = [
    `اسم المادة: ${input.subjectName}`,
    `عنوان البحث المقترح: ${input.title}`,
    `اللغة المطلوبة للبحث: ${langName}`,
    `عدد الصفحات التقريبي المستهدف: من 5 إلى 15 صفحة`,
    ``,
    `إجابات الطالب على الاستبيان الثابت:`,
    answersLines,
  ].join("\n");

  return { system, user };
}

interface GeminiResponse {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string }> };
    finishReason?: string;
  }>;
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; totalTokenCount?: number };
}

export interface GeminiResult {
  content: ResearchContent;
  model: string;
  inputTokens: number;
  outputTokens: number;
}

/** يستدعي Gemini API من الخادم فقط (المفتاح لا يغادر الخادم) */
export async function generateResearch(input: GenerateInput): Promise<GeminiResult> {
  const env = getEnv();
  const missing = missingAiSetup();
  if (missing.length) {
    throw new ApiError(503, "AI_NOT_CONFIGURED", `خدمة الذكاء الاصطناعي غير مُعدّة: ${missing.join(", ")}`);
  }
  const { system, user } = buildPrompt(input);
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(env.geminiModel)}:generateContent`;

  const body = {
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: "user", parts: [{ text: user }] }],
    generationConfig: {
      temperature: 0.7,
      maxOutputTokens: 8192,
      responseMimeType: "application/json",
    },
  };

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": env.geminiApiKey },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(90_000),
  });

  if (!res.ok) {
    const detail = res.status === 429 ? "تم تجاوز حد الاستخدام، حاول لاحقًا." : "تعذر الاتصال بخدمة الذكاء الاصطناعي.";
    throw new ApiError(502, "AI_REQUEST_FAILED", detail);
  }
  const data = (await res.json()) as GeminiResponse;
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
  if (!text.trim()) {
    throw new ApiError(502, "AI_EMPTY_RESPONSE", "لم تُرجع خدمة الذكاء الاصطناعي أي محتوى.");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new ApiError(502, "AI_INVALID_RESPONSE", "تعذر قراءة استجابة الذكاء الاصطناعي.");
  }

  const content = normalizeContent(parsed, input.language);
  return {
    content,
    model: env.geminiModel,
    inputTokens: data.usageMetadata?.promptTokenCount ?? 0,
    outputTokens: data.usageMetadata?.candidatesTokenCount ?? 0,
  };
}

/** تحقق من بنية المحتوى القادم وتعديله للشكل القياسي */
export function normalizeContent(raw: unknown, fallbackLang: Lang): ResearchContent {
  const r = raw as Partial<ResearchContent> | null;
  if (!r || typeof r !== "object" || !Array.isArray(r.sections) || r.sections.length === 0) {
    throw new ApiError(502, "AI_INVALID_RESPONSE", "بنية المحتوى المُعادة غير صالحة.");
  }
  const sections = r.sections.slice(0, 30).map((s, i) => ({
    id: String(s.id || `sec-${i + 1}`).slice(0, 60),
    title: String(s.title || `قسم ${i + 1}`).slice(0, 300),
    blocks: (Array.isArray(s.blocks) ? s.blocks : [])
      // نحتفظ فقط بأنواع الكتل المسموحة ونحذف الكتل الفارغة أو غير المسموحة
      .filter((b) => {
        const allowed = ["heading", "paragraph", "bullets", "numbered", "quote"] as const;
        if (!allowed.includes(b.type as never)) return false;
        const text = String(b.text || "").trim();
        const items = Array.isArray(b.items) ? b.items.map((x) => String(x).trim()).filter(Boolean) : [];
        return text.length > 0 || items.length > 0;
      })
      .slice(0, 80)
      .map((b, j) => {
        const items = Array.isArray(b.items)
          ? b.items.map((x) => String(x).trim()).filter(Boolean).slice(0, 60).map((x) => x.slice(0, 2000))
          : [];
        return {
          id: String(b.id || `b-${i}-${j}`).slice(0, 60),
          type: b.type as "heading" | "paragraph" | "bullets" | "numbered" | "quote",
          text: String(b.text || "").trim().slice(0, 20000),
          ...(items.length ? { items } : {}),
        };
      }),
  })).filter((s) => s.blocks.length > 0 || s.title.trim().length > 0);
  return {
    title: String(r.title || "بحث").slice(0, 400),
    language: r.language === "en" ? "en" : r.language === "ar" ? "ar" : fallbackLang,
    sections,
    references: (Array.isArray(r.references) ? r.references : [])
      .map((x) => String(x).trim())
      .filter(Boolean)
      .slice(0, 60)
      .map((x) => x.slice(0, 600)),
    notes: String(r.notes || "").slice(0, 5000),
    disclaimers: (Array.isArray(r.disclaimers) ? r.disclaimers : [])
      .map((x) => String(x).trim())
      .filter(Boolean)
      .slice(0, 10)
      .map((x) => x.slice(0, 500)),
  };
}
