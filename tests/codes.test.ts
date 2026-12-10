import { describe, it, expect } from "vitest";
import { generateCode, normalizeCode, isValidCodeFormat, pickCredit, CODE_ALPHABET } from "../api/_lib/codes";

describe("أكواد التفعيل", () => {
  it("توليد كود بالصيغة الصحيحة وغير قابل للالتباس", () => {
    const code = generateCode();
    expect(code).toMatch(/^MR1-[A-HJ-KM-NP-Z2-9]{10}$/);
    expect(isValidCodeFormat(code)).toBe(true);
    // محارف غير ملتبسة فقط (بدون 0/O/1/I/L)
    for (const ch of code.slice(4)) {
      expect(CODE_ALPHABET).toContain(ch);
      expect("0O1IL").not.toContain(ch);
    }
  });

  it("أكواد متعددة لا تتكرر", () => {
    const set = new Set(Array.from({ length: 200 }, () => generateCode()));
    expect(set.size).toBe(200);
  });

  it("تطبيع الكود: مسافات وأحرف صغيرة", () => {
    expect(normalizeCode("  mr1-abc1234567  ")).toBe("MR1-ABC1234567");
    expect(isValidCodeFormat(normalizeCode("mr1-mmmmmmmmmm"))).toBe(true);
    expect(isValidCodeFormat("BAD-CODE")).toBe(false);
    expect(isValidCodeFormat("MR1-ABC123456")).toBe(false); // ناقص
  });

  it("اختيار الرصيد: مادة مطابقة أولًا ثم أي مادة", () => {
    const credits = [
      { id: "a", subject_id: null, consumed_at: null },
      { id: "b", subject_id: "subj-1", consumed_at: null },
      { id: "c", subject_id: "subj-2", consumed_at: "2026-01-01" },
    ];
    expect(pickCredit(credits, "subj-1")?.id).toBe("b"); // مطابقة
    expect(pickCredit(credits, "subj-x")?.id).toBe("a"); // أي مادة
    expect(pickCredit(credits, "subj-2")?.id).toBe("a"); // المستهلك لا يُختار
    expect(pickCredit([], "s")).toBeNull();
  });
});
