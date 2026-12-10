/**
 * تصدير PDF عربي — pdfkit + تشكيل يدوي (arabic.ts) + خط Amiri.
 * الأسطر تُلف يدويًا وتُعكس BIDI لكل سطر (ترتيب رأسي صحيح).
 */
import PDFDocument from "pdfkit";
import fs from "node:fs";
import path from "node:path";
import { visualLine, wrapRtl } from "../arabic.js";
import type { ExportInput } from "./model.js";
import { GRADE_LABEL, PLATFORM_NAME } from "./model.js";

const GREEN = "#0C6846";
const GOLD = "#B8841A";
const INK = "#1d2b33";

function fontPaths(): { regular: string; bold: string } {
  const candidates = [
    path.join(process.cwd(), "assets", "fonts"),
    path.join(process.cwd(), "tool", "fonts"),
    path.join(__dirname, "..", "..", "..", "assets", "fonts"),
    path.join(__dirname, "..", "..", "..", "tool", "fonts"),
  ];
  for (const dir of candidates) {
    const regular = path.join(dir, "Amiri-Regular.ttf");
    const bold = path.join(dir, "Amiri-Bold.ttf");
    if (fs.existsSync(regular) && fs.existsSync(bold)) return { regular, bold };
  }
  throw new Error("Amiri fonts not found");
}

export async function exportPdf(input: ExportInput): Promise<Buffer> {
  const { cover, content } = input;
  const fonts = fontPaths();
  const doc = new PDFDocument({ size: "A4", margin: 56, bufferPages: true });
  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((resolve) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
  });

  doc.registerFont("Amiri", fonts.regular);
  doc.registerFont("Amiri-Bold", fonts.bold);

  const pageW = doc.page.width;
  const pageH = doc.page.height;
  const margin = 56;
  const contentW = pageW - margin * 2;
  const bottomY = pageH - margin - 20;

  let y = margin;

  // ---------- الغلاف ----------
  doc.font("Amiri-Bold").fontSize(16).fillColor(GREEN);
  const brand = visualLine(PLATFORM_NAME);
  doc.text(brand, margin, 90, { width: contentW, align: "center" });

  doc.fontSize(22).fillColor(INK);
  for (const line of wrapRtl(cover.title, { measure: (s) => doc.widthOfString(s), maxWidth: contentW })) {
    doc.text(line, margin, y + 60, { width: contentW, align: "center", lineBreak: false });
    y = doc.y + 6;
  }

  y = Math.max(y + 40, 220);
  doc.font("Amiri").fontSize(12).fillColor(INK);
  const meta = [
    `إعداد الطالب: ${cover.studentName}`,
    `الصف: ${GRADE_LABEL}`,
    `المادة: ${cover.subjectName}`,
    `المدرسة: ${cover.school || "—"}`,
    `تاريخ الإنشاء: ${cover.date}`,
  ];
  for (const m of meta) {
    for (const line of wrapRtl(m, { measure: (s) => doc.widthOfString(s), maxWidth: contentW })) {
      doc.text(line, margin, y, { width: contentW, align: "center", lineBreak: false });
      y = doc.y + 8;
    }
  }

  doc.font("Amiri").fontSize(9).fillColor(GOLD);
  const notice = visualLine("أُنشئ هذا الملف بواسطة MR1 Research Studio — يجب مراجعة المحتوى والمصادر قبل التسليم.");
  doc.text(notice, margin, pageH - 120, { width: contentW, align: "center", lineBreak: false });

  // ---------- المحتوى ----------
  doc.addPage();
  y = margin;

  const ensureSpace = (need: number) => {
    if (y + need > bottomY) {
      doc.addPage();
      y = margin;
    }
  };

  const drawLines = (text: string, opts: { size: number; font: string; color: string; indent?: number; lineGap?: number }) => {
    doc.font(opts.font).fontSize(opts.size).fillColor(opts.color);
    const indent = opts.indent ?? 0;
    for (const line of wrapRtl(text, { measure: (s) => doc.widthOfString(s), maxWidth: contentW - indent })) {
      ensureSpace(opts.size + (opts.lineGap ?? 6));
      doc.text(line, margin + indent, y, { width: contentW - indent, align: "right", lineBreak: false });
      y += opts.size + (opts.lineGap ?? 6);
    }
  };

  for (const section of content.sections) {
    ensureSpace(40);
    drawLines(section.title, { size: 16, font: "Amiri-Bold", color: GREEN, lineGap: 10 });
    y += 6;
    for (const block of section.blocks) {
      if (block.type === "heading") {
        ensureSpace(30);
        drawLines(block.text, { size: 13, font: "Amiri-Bold", color: INK, lineGap: 8 });
        y += 4;
      } else if (block.type === "bullets" || block.type === "numbered") {
        const items = block.items?.length ? block.items : block.text.split("\n");
        items.forEach((item, i) => {
          const mark = block.type === "numbered" ? `${i + 1}.` : "•";
          drawLines(`${item} ${mark}`, { size: 11.5, font: "Amiri", color: INK, indent: 14, lineGap: 6 });
        });
        y += 4;
      } else if (block.type === "quote") {
        drawLines(block.text, { size: 12, font: "Amiri-Bold", color: GREEN, indent: 18, lineGap: 8 });
        y += 6;
      } else {
        drawLines(block.text, { size: 11.5, font: "Amiri", color: INK, lineGap: 7 });
        y += 5;
      }
    }
    y += 8;
  }

  if (content.references.length) {
    ensureSpace(40);
    drawLines(content.language === "en" ? "References" : "المراجع", { size: 16, font: "Amiri-Bold", color: GREEN, lineGap: 10 });
    content.references.forEach((ref, i) => {
      drawLines(`${ref} ${i + 1}.`, { size: 10.5, font: "Amiri", color: INK, indent: 16, lineGap: 6 });
    });
    y += 6;
  }

  if (content.disclaimers.length || content.notes) {
    ensureSpace(40);
    drawLines("ملاحظات وتنبيهات", { size: 16, font: "Amiri-Bold", color: GOLD, lineGap: 10 });
    for (const d of content.disclaimers) drawLines(`• ${d}`, { size: 10.5, font: "Amiri", color: INK, indent: 10 });
    if (content.notes) drawLines(content.notes, { size: 10.5, font: "Amiri", color: INK });
  }

  // ---------- ترقيم الصفحات + ترويسة ----------
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    if (i > range.start) {
      doc.font("Amiri").fontSize(8).fillColor("#7a8b93");
      const head = visualLine(`${cover.title} — ${PLATFORM_NAME}`);
      doc.text(head, margin, 28, { width: contentW, align: "right", lineBreak: false });
    }
    doc.font("Amiri").fontSize(9).fillColor("#7a8b93");
    doc.text(String(i + 1), margin, pageH - 40, { width: contentW, align: "center", lineBreak: false });
  }

  doc.end();
  return done;
}
