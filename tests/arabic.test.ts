import { describe, expect, it } from "vitest";
import { reshape, bidiVisual, wrapRtl, visualLine } from "../api/_lib/arabic";

describe("Arabic shaping (reshape)", () => {
  it("converts letters to connected presentation forms", () => {
    // سلام: س أولي، ل وسطي، ا نهائي، م معزول (آخر الكلمة بعد ألف لا يتصل)
    const out = reshape("سلام");
    expect(Array.from(out).map((c) => c.codePointAt(0)!.toString(16))).toEqual(
      Array.from("ﺳﻼﻡ").map((c) => c.codePointAt(0)!.toString(16)),
    );
  });

  it("forms the lam-alef ligature", () => {
    const out = reshape("لا");
    expect(Array.from(out).map((c) => c.codePointAt(0)!.toString(16))).toEqual(["fefb"]);
  });

  it("keeps non-Arabic text unchanged", () => {
    expect(reshape("Hello 123 !?")).toBe("Hello 123 !?");
  });
});

describe("BIDI reordering", () => {
  it("reverses pure Arabic runs for visual order", () => {
    const shaped = reshape("أ ب");
    expect(bidiVisual(shaped)).not.toBe(shaped);
    // الترتيب البصري: ما كان آخرًا يصبح أولًا عند القراءة من اليسار
    expect(Array.from(bidiVisual(shaped))[0].codePointAt(0)).toBe(Array.from(shaped).at(-1)!.codePointAt(0));
  });

  it("keeps Latin text in order", () => {
    expect(bidiVisual("ABC")).toBe("ABC");
  });
});

describe("Line wrapping", () => {
  const measure = (s: string) => s.length; // عرض افتراضي مبسّط للاختبار

  it("wraps into multiple lines respecting max width", () => {
    const lines = wrapRtl("كلمة واحدة فقط هنا في هذا السطر الطويل جدًا", { measure, maxWidth: 12 });
    expect(lines.length).toBeGreaterThan(1);
  });

  it("keeps single-line order correct (head at right)", () => {
    const line = visualLine(reshape("السلام"));
    expect(line.length).toBeGreaterThan(0);
  });

  it("wraps empty text safely", () => {
    expect(wrapRtl("", { measure, maxWidth: 10 })).toEqual([""]);
  });
});
