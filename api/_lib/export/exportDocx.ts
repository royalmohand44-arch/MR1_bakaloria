/**
 * تصدير DOCX — يعتمد على تشكيل Word التلقائي (rtl: true) دون معالجة مسبقة.
 */
import {
  AlignmentType,
  Document,
  Footer,
  HeadingLevel,
  Packer,
  PageNumber,
  Paragraph,
  TextRun,
} from "docx";
import type { ExportInput } from "./model.js";
import { GRADE_LABEL, PLATFORM_NAME } from "./model.js";

function para(text: string, opts: { bold?: boolean; size?: number; align?: (typeof AlignmentType)[keyof typeof AlignmentType]; rtl?: boolean; after?: number } = {}): Paragraph {
  return new Paragraph({
    alignment: opts.align ?? AlignmentType.RIGHT,
    bidirectional: opts.rtl ?? true,
    spacing: { after: opts.after ?? 120 },
    children: [new TextRun({ text, bold: opts.bold, size: opts.size ?? 24, font: "Tajawal" })],
  });
}

export async function exportDocx(input: ExportInput): Promise<Buffer> {
  const { cover, content } = input;
  const isEn = content.language === "en";
  const children: Paragraph[] = [];

  // صفحة الغلاف
  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 2400, after: 240 },
      children: [new TextRun({ text: PLATFORM_NAME, bold: true, size: 32, color: "0C6846", font: "Tajawal" })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 480 },
      children: [new TextRun({ text: cover.title, bold: true, size: 40, font: "Tajawal" })],
    }),
    para(`إعداد الطالب: ${cover.studentName}`, { align: AlignmentType.CENTER }),
    para(`الصف: ${GRADE_LABEL}`, { align: AlignmentType.CENTER }),
    para(`المادة: ${cover.subjectName}`, { align: AlignmentType.CENTER }),
    para(`المدرسة: ${cover.school || "—"}`, { align: AlignmentType.CENTER }),
    para(`تاريخ الإنشاء: ${cover.date}`, { align: AlignmentType.CENTER }),
    new Paragraph({ pageBreakBefore: true, children: [] }),
  );

  for (const section of content.sections) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        alignment: isEn ? AlignmentType.LEFT : AlignmentType.RIGHT,
        bidirectional: !isEn,
        spacing: { before: 240, after: 160 },
        children: [new TextRun({ text: section.title, bold: true, size: 30, color: "0C6846", font: "Tajawal" })],
      }),
    );
    for (const block of section.blocks) {
      if (block.type === "heading") {
        children.push(
          new Paragraph({
            alignment: isEn ? AlignmentType.LEFT : AlignmentType.RIGHT,
            bidirectional: !isEn,
            spacing: { before: 160, after: 100 },
            children: [new TextRun({ text: block.text, bold: true, size: 26, font: "Tajawal" })],
          }),
        );
      } else if (block.type === "bullets" || block.type === "numbered") {
        const items = block.items?.length ? block.items : block.text.split("\n");
        items.forEach((item, i) => {
          const mark = block.type === "numbered" ? `${i + 1}. ` : "• ";
          children.push(para(mark + item, { after: 80 }));
        });
      } else if (block.type === "quote") {
        children.push(para(block.text, { bold: true, after: 120 }));
      } else {
        children.push(para(block.text, { after: 120 }));
      }
    }
  }

  if (content.references.length) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        alignment: isEn ? AlignmentType.LEFT : AlignmentType.RIGHT,
        bidirectional: !isEn,
        children: [new TextRun({ text: isEn ? "References" : "المراجع", bold: true, size: 30, color: "0C6846", font: "Tajawal" })],
      }),
    );
    content.references.forEach((ref, i) => children.push(para(`${i + 1}. ${ref}`, { after: 80 })));
  }

  if (content.disclaimers.length || content.notes) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        alignment: isEn ? AlignmentType.LEFT : AlignmentType.RIGHT,
        bidirectional: !isEn,
        children: [new TextRun({ text: isEn ? "Notes" : "ملاحظات وتنبيهات", bold: true, size: 30, color: "B8841A", font: "Tajawal" })],
      }),
    );
    for (const d of content.disclaimers) children.push(para(`• ${d}`, { after: 80 }));
    if (content.notes) children.push(para(content.notes, { after: 120 }));
  }

  const doc = new Document({
    creator: PLATFORM_NAME,
    title: cover.title,
    sections: [
      {
        properties: {},
        children,
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({ text: `${PLATFORM_NAME} — صفحة `, size: 18, font: "Tajawal" }),
                  new TextRun({ children: [PageNumber.CURRENT], size: 18 }),
                ],
              }),
            ],
          }),
        },
      },
    ],
  });

  const out = await Packer.toBuffer(doc);
  return Buffer.from(out);
}
