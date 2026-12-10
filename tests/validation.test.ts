import { describe, expect, it } from "vitest";
import { signupSchema, loginSchema, createProjectSchema, validateAnswers, researchContentSchema } from "../shared/validation";

describe("signupSchema", () => {
  it("accepts valid signup", () => {
    const r = signupSchema.safeParse({
      full_name: "أحمد محمد علي",
      email: "student@example.com",
      password: "secret123",
      password_confirm: "secret123",
    });
    expect(r.success).toBe(true);
  });

  it("rejects mismatched passwords", () => {
    const r = signupSchema.safeParse({
      full_name: "أحمد محمد علي",
      email: "student@example.com",
      password: "secret123",
      password_confirm: "different",
    });
    expect(r.success).toBe(false);
  });

  it("rejects weak password", () => {
    const r = signupSchema.safeParse({
      full_name: "أحمد",
      email: "student@example.com",
      password: "abcdefgh",
      password_confirm: "abcdefgh",
    });
    expect(r.success).toBe(false);
  });
});

describe("loginSchema / createProjectSchema", () => {
  it("validates login", () => {
    expect(loginSchema.safeParse({ email: "a@b.com", password: "x" }).success).toBe(true);
    expect(loginSchema.safeParse({ email: "bad", password: "x" }).success).toBe(false);
  });

  it("restricts subjects to the four allowed slugs", () => {
    expect(createProjectSchema.safeParse({ subject_slug: "arabic" }).success).toBe(true);
    expect(createProjectSchema.safeParse({ subject_slug: "physics" }).success).toBe(false);
  });
});

describe("validateAnswers", () => {
  const questions = [
    { code: "topic_title", is_required: true, field_type: "text" },
    { code: "why", is_required: true, field_type: "textarea" },
    { code: "optional", is_required: false, field_type: "textarea" },
  ];

  it("detects completeness", () => {
    const r = validateAnswers(questions, { topic_title: "عنوان", why: "سبب" });
    expect(r.complete).toBe(true);
    expect(r.missing).toEqual([]);
  });

  it("reports missing required answers", () => {
    const r = validateAnswers(questions, { topic_title: "" });
    expect(r.complete).toBe(false);
    expect(r.missing).toContain("why");
    expect(r.missing).not.toContain("optional");
  });

  it("treats empty arrays as missing", () => {
    const r = validateAnswers(questions, { topic_title: "t", why: [], optional: ["x"] });
    expect(r.complete).toBe(false);
  });
});

describe("researchContentSchema", () => {
  it("accepts a minimal valid research content", () => {
    const r = researchContentSchema.safeParse({
      title: "بحث",
      language: "ar",
      sections: [{ id: "s1", title: "مقدمة", blocks: [{ id: "b1", type: "paragraph", text: "نص" }] }],
      references: [],
      notes: "",
      disclaimers: ["تنبيه"],
    });
    expect(r.success).toBe(true);
  });

  it("rejects content without sections", () => {
    const r = researchContentSchema.safeParse({ title: "x", language: "ar", sections: [], references: [], notes: "", disclaimers: [] });
    expect(r.success).toBe(false);
  });
});
