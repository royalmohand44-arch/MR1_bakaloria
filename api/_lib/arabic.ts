/**
 * معالجة النص العربي للتصدير إلى PDF:
 * 1) التشكيل: تحويل الحروف إلى أشكالها (معزول/نهائي/أولي/وسطي) لأن مكتبات PDF
 *    لا تدعم تشكيل OpenType.
 * 2) الترتيب ثنائي الاتجاه (BIDI) لكل سطر على حدة.
 * 3) التفاف الأسطر يدويًا بقياس عرض الكلمات لضمان ترتيب رأسي صحيح.
 */
import bidiFactory from "bidi-js";

type EmbedResult = { levels: number[]; paragraphs: unknown };
type BidiApi = {
  getEmbeddingLevels?: (s: string, opts?: { paragraphLevel?: number }) => EmbedResult;
  getReorderedString?: (s: string, levels: EmbedResult) => string;
};
let bidiApi: BidiApi | null = null;
function bidi(): BidiApi {
  if (!bidiApi) {
    const f = bidiFactory as unknown as (() => BidiApi) | BidiApi;
    bidiApi = typeof f === "function" ? (f as () => BidiApi)() : f;
  }
  return bidiApi;
}

/** عكس اتجاه السطر (BIDI) */
export function bidiVisual(shaped: string): string {
  const api = bidi();
  if (api.getEmbeddingLevels && api.getReorderedString) {
    const levels = api.getEmbeddingLevels(shaped, { paragraphLevel: -1 });
    return api.getReorderedString(shaped, levels);
  }
  // Fallback: عكس السطر (لا يعالج الأرقام المختلطة بدقة)
  return Array.from(shaped).reverse().join("");
}

// جدول أشكال الحروف العربية: [معزول, نهائي, أولي, وسطي] — null = غير موجود
const FORMS: Record<number, [number, number, number | null, number | null]> = {
  0x0622: [0xfe81, 0xfe82, null, null], // آ
  0x0623: [0xfe83, 0xfe84, null, null], // أ
  0x0625: [0xfe87, 0xfe88, null, null], // إ
  0x0624: [0xfe85, 0xfe86, null, null], // ؤ
  0x0626: [0xfe89, 0xfe8a, 0xfe8b, 0xfe8c], // ئ
  0x0627: [0xfe8d, 0xfe8e, null, null], // ا
  0x0628: [0xfe8f, 0xfe90, 0xfe91, 0xfe92], // ب
  0x0629: [0xfe93, 0xfe94, null, null], // ة
  0x062a: [0xfe95, 0xfe96, 0xfe97, 0xfe98], // ت
  0x062b: [0xfe99, 0xfe9a, 0xfe9b, 0xfe9c], // ث
  0x062c: [0xfe9d, 0xfe9e, 0xfe9f, 0xfea0], // ج
  0x062d: [0xfea1, 0xfea2, 0xfea3, 0xfea4], // ح
  0x062e: [0xfea5, 0xfea6, 0xfea7, 0xfea8], // خ
  0x062f: [0xfea9, 0xfeaa, null, null], // د
  0x0630: [0xfeab, 0xfeac, null, null], // ذ
  0x0631: [0xfead, 0xfeae, null, null], // ر
  0x0632: [0xfeaf, 0xfeb0, null, null], // ز
  0x0633: [0xfeb1, 0xfeb2, 0xfeb3, 0xfeb4], // س
  0x0634: [0xfeb5, 0xfeb6, 0xfeb7, 0xfeb8], // ش
  0x0635: [0xfeb9, 0xfeba, 0xfebb, 0xfebc], // ص
  0x0636: [0xfebd, 0xfebe, 0xfebf, 0xfec0], // ض
  0x0637: [0xfec1, 0xfec2, 0xfec3, 0xfec4], // ط
  0x0638: [0xfec5, 0xfec6, 0xfec7, 0xfec8], // ظ
  0x0639: [0xfec9, 0xfeca, 0xfecc, 0xfecc], // ع  (ملاحظة: الوسطي فعليًا 0xFECC، الأولي 0xFECB)
  0x063a: [0xfecd, 0xfece, 0xfecf, 0xfed0], // غ
  0x0641: [0xfed1, 0xfed2, 0xfed3, 0xfed4], // ف
  0x0642: [0xfed5, 0xfed6, 0xfed7, 0xfed8], // ق
  0x0643: [0xfed9, 0xfeda, 0xfedb, 0xfedc], // ك
  0x0644: [0xfedd, 0xfede, 0xfedf, 0xfee0], // ل
  0x0645: [0xfee1, 0xfee2, 0xfee3, 0xfee4], // م
  0x0646: [0xfee5, 0xfee6, 0xfee7, 0xfee8], // ن
  0x0647: [0xfee9, 0xfeea, 0xfeeb, 0xfeec], // ه
  0x0648: [0xfeed, 0xfeee, null, null], // و
  0x0649: [0xfeef, 0xfef0, null, null], // ى
  0x064a: [0xfef1, 0xfef2, 0xfef3, 0xfef4], // ي
};
// تصحيح أشكال العين
FORMS[0x0639] = [0xfec9, 0xfeca, 0xfecb, 0xfecc];

// حروف لاتتصل بما بعدها (اتصال أيمن فقط)
const RIGHT_ONLY = new Set<number>([
  0x0622, 0x0623, 0x0625, 0x0624, 0x0627, 0x0629, 0x062f, 0x0630, 0x0631, 0x0632, 0x0648, 0x0649,
]);

// روابط لام + ألف
const LAM_ALEF: Record<number, [number, number]> = {
  0x0622: [0xfef5, 0xfef6], // لآ
  0x0623: [0xfef7, 0xfef8], // لأ
  0x0625: [0xfef9, 0xfefa], // لإ
  0x0627: [0xfefb, 0xfefc], // لا
};

// علامات تشكيل شفافة (لا تؤثر على الاتصال)
const TRANSPARENT = new Set<number>();
for (let c = 0x064b; c <= 0x065f; c++) TRANSPARENT.add(c);
TRANSPARENT.add(0x0670);
TRANSPARENT.add(0x0640); // تطويل: وصل شفاف

function isArabicLetter(cp: number): boolean {
  return (cp >= 0x0621 && cp <= 0x064a) || (cp >= 0x066e && cp <= 0x06d3);
}

/** يحول النص العربي إلى أشكال الاتصال (presentation forms) */
export function reshape(text: string): string {
  const chars = Array.from(text);
  const out: string[] = [];
  for (let i = 0; i < chars.length; i++) {
    const cp = chars[i].codePointAt(0)!;
    if (!isArabicLetter(cp) || !FORMS[cp]) {
      out.push(chars[i]);
      continue;
    }
    // اتجاه الاتصال
    const joinsRight = true; // كل الحروف العربية تتصل بما قبلها على يمينها إن وُجد
    const joinsLeft = !RIGHT_ONLY.has(cp);

    // الحرف السابق الفعلي (تخطي الشفاف)
    let prevConnects = false;
    for (let k = i - 1; k >= 0; k--) {
      const pc = chars[k].codePointAt(0)!;
      if (TRANSPARENT.has(pc)) continue;
      prevConnects = isArabicLetter(pc) && !RIGHT_ONLY.has(pc);
      break;
    }
    // الحرف التالي الفعلي
    let nextConnects = false;
    for (let k = i + 1; k < chars.length; k++) {
      const nc = chars[k].codePointAt(0)!;
      if (TRANSPARENT.has(nc)) continue;
      nextConnects = isArabicLetter(nc) && nc !== 0x0621; // الهمزة لا تتصل
      break;
    }

    // رابطة لام + ألف
    if (cp === 0x0644) {
      let handled = false;
      for (let k = i + 1; k < chars.length; k++) {
        const nc = chars[k].codePointAt(0)!;
        if (TRANSPARENT.has(nc)) continue;
        const lig = LAM_ALEF[nc];
        if (lig) {
          out.push(String.fromCodePoint(prevConnects ? lig[1] : lig[0]));
          i = k; // استهلاك الألف
        } else {
          // لم نجد ألفًا — أكمل المعالجة العادية للام
          const f = FORMS[cp];
          const right = prevConnects && joinsRight;
          const left = nextConnects && joinsLeft;
          out.push(String.fromCodePoint(right && left && f[3] ? f[3] : right ? f[1] : left && f[2] ? f[2] : f[0]));
        }
        handled = true;
        break;
      }
      // اللام آخر النص (لا يوجد حرف بعده)
      if (!handled) {
        const f = FORMS[cp];
        out.push(String.fromCodePoint(prevConnects ? f[1] : f[0]));
      }
      continue;
    }

    const f = FORMS[cp];
    const right = prevConnects && joinsRight;
    const left = nextConnects && joinsLeft;
    const form = right && left && f[3] ? f[3] : right ? f[1] : left && f[2] ? f[2] : f[0];
    out.push(String.fromCodePoint(form));
  }
  return out.join("");
}

export interface WrapOptions {
  measure: (s: string) => number;
  maxWidth: number;
}

/** يقسم النص إلى أسطر (بترتيب القراءة) ثم يُشكّل ويعكس كل سطر */
export function wrapRtl(text: string, opts: WrapOptions): string[] {
  // التشكيل أولًا ثم القياس والالتفاف على الكلمات المشكَّلة
  const words = reshape(text).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [""];
  const spaceW = opts.measure(" ");
  const lines: string[] = [];
  let cur: string[] = [];
  let curW = 0;
  for (const w of words) {
    const wW = opts.measure(w);
    const add = wW + (cur.length ? spaceW : 0);
    if (cur.length && curW + add > opts.maxWidth) {
      lines.push(bidiVisual(cur.join(" ")));
      cur = [w];
      curW = wW;
    } else {
      cur.push(w);
      curW += add;
    }
  }
  if (cur.length) lines.push(bidiVisual(cur.join(" ")));
  return lines;
}

/** نص مفرد جاهز للرسم (سطر واحد) */
export function visualLine(text: string): string {
  return bidiVisual(reshape(text));
}
