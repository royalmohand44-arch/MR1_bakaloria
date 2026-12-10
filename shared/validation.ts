import { z } from "zod";

export const signupSchema = z
  .object({
    full_name: z.string().trim().min(3, "الاسم الكامل مطلوب (3 أحرف على الأقل)").max(120),
    email: z.string().trim().email("البريد الإلكتروني غير صالح"),
    password: z
      .string()
      .min(8, "كلمة المرور 8 أحرف على الأقل")
      .max(72)
      .regex(/[A-Za-z]/, "يجب أن تحتوي كلمة المرور على حرف واحد على الأقل")
      .regex(/[0-9]/, "يجب أن تحتوي كلمة المرور على رقم واحد على الأقل"),
    password_confirm: z.string(),
  })
  .refine((v) => v.password === v.password_confirm, {
    message: "كلمتا المرور غير متطابقتين",
    path: ["password_confirm"],
  });

export const loginSchema = z.object({
  email: z.string().trim().email("البريد الإلكتروني غير صالح"),
  password: z.string().min(1, "كلمة المرور مطلوبة"),
});

export const createProjectSchema = z.object({
  subject_slug: z.enum(["arabic", "english", "history", "programming"]),
  title: z.string().trim().min(3, "عنوان البحث مطلوب").max(200).optional(),
});

export const answersSchema = z.object({
  answers: z.record(z.string(), z.union([z.string().max(5000), z.array(z.string().max(500))])),
});

export const paymentCreateSchema = z.object({
  project_id: z.string().uuid(),
  idempotency_key: z.string().min(8).max(120),
});

export const blockSchema = z.object({
  id: z.string().min(1).max(60),
  type: z.enum(["heading", "paragraph", "bullets", "numbered", "quote"]),
  text: z.string().max(20000),
  items: z.array(z.string().max(2000)).max(60).optional(),
  align: z.enum(["right", "center", "left", "justify"]).optional(),
  dir: z.enum(["ar", "en"]).optional(),
});

export const sectionSchema = z.object({
  id: z.string().min(1).max(60),
  title: z.string().min(1).max(300),
  blocks: z.array(blockSchema).max(80),
});

export const researchContentSchema = z.object({
  title: z.string().min(1).max(400),
  language: z.enum(["ar", "en"]),
  sections: z.array(sectionSchema).min(1).max(30),
  references: z.array(z.string().max(600)).max(60),
  notes: z.string().max(5000),
  disclaimers: z.array(z.string().max(500)).max(10),
});

export const projectUpdateSchema = z.object({
  title: z.string().trim().min(3).max(200).optional(),
  generated_content: researchContentSchema.optional(),
});

export const redeemCodeSchema = z.object({
  code: z.string().trim().min(4).max(40),
  project_id: z.string().uuid().optional(),
});

export const activateSchema = z.object({
  code: z.string().trim().min(4).max(40).optional(),
});

export const codeGenerateSchema = z.object({
  kind: z.enum(["project", "package"]),
  subject_id: z.string().uuid().nullish(),
  count: z.number().int().min(1).max(50).optional(),
  note: z.string().trim().max(200).optional(),
});

/** يتحقق من اكتمال الإجابات مقابل أسئلة الاستبيان */
export function validateAnswers(
  questions: Array<{ code: string; is_required: boolean; field_type: string }>,
  answers: Record<string, string | string[] | undefined>,
): { complete: boolean; missing: string[] } {
  const missing: string[] = [];
  for (const q of questions) {
    const val = answers[q.code];
    const empty =
      val === undefined ||
      val === null ||
      (typeof val === "string" && val.trim() === "") ||
      (Array.isArray(val) && val.length === 0);
    if (q.is_required && empty) missing.push(q.code);
  }
  return { complete: missing.length === 0, missing };
}
