import type { VercelRequest, VercelResponse } from "@vercel/node";
import { handler, fail, ApiError } from "../../_lib/http";
import { supabaseAdmin, requireUser, requireProfile } from "../../_lib/supabaseAdmin";
import { getOwnedProject } from "../../_lib/project";
import { exportDocx } from "../../_lib/export/exportDocx";
import { exportPdf } from "../../_lib/export/exportPdf";
import type { ExportInput } from "../../_lib/export/model";

/** تصدير البحث فعليًا كملف PDF أو DOCX */
export default handler(async (req: VercelRequest, res: VercelResponse) => {
  if ((req.method || "").toUpperCase() !== "GET") {
    res.setHeader("Allow", "GET");
    return fail(res, 405, "METHOD_NOT_ALLOWED", "GET فقط.");
  }
  const user = await requireUser(req.headers.authorization);
  const profile = await requireProfile(user.id);
  const admin = supabaseAdmin();
  const id = String(req.query.id || "");
  const format = String(req.query.format || "pdf").toLowerCase();
  const project = await getOwnedProject(admin, id, user.id);

  if (!project.generated_content) throw new ApiError(409, "NO_CONTENT", "لا يوجد بحث للتصدير بعد.");
  if (!["pdf", "docx"].includes(format)) throw new ApiError(422, "VALIDATION_ERROR", "صيغة غير مدعومة.");

  const { data: subject } = await admin
    .from("subjects")
    .select("name")
    .eq("id", project.subject_id)
    .single();

  const input: ExportInput = {
    cover: {
      title: project.title || project.generated_content.title,
      studentName: profile.full_name || profile.email,
      grade: "تانية ثانوي",
      subjectName: subject?.name ?? "",
      date: new Date().toLocaleDateString("ar-EG", { year: "numeric", month: "long", day: "numeric" }),
      school: "—",
    },
    content: project.generated_content,
  };

  const safeTitle = (project.title || "research").replace(/[^\p{L}\p{N}\-_ ]/gu, "").slice(0, 60) || "research";

  if (format === "pdf") {
    const buf = await exportPdf(input);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="MR1-${safeTitle}.pdf"; filename*=UTF-8''${encodeURIComponent(`MR1-${safeTitle}.pdf`)}`);
    res.status(200).send(buf);
    return;
  }

  const buf = await exportDocx(input);
  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
  res.setHeader("Content-Disposition", `attachment; filename="MR1-${safeTitle}.docx"; filename*=UTF-8''${encodeURIComponent(`MR1-${safeTitle}.docx`)}`);
  res.status(200).send(buf);
});
