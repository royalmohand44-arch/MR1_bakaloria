import { afterEach, beforeEach, describe, expect, it } from "vitest";

const ENV_KEYS = [
  "PAYMENT_PROVIDER",
  "PAYMENT_PROVIDER_SECRET",
  "PAYMENT_WEBHOOK_SECRET",
  "NODE_ENV",
] as const;

const saved: Record<string, string | undefined> = {};

describe("Payment providers", () => {
  beforeEach(() => {
    for (const k of ENV_KEYS) saved[k] = process.env[k];
  });
  afterEach(() => {
    for (const k of ENV_KEYS) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  });

  it("NullProvider is not configured and fails with a clear code", async () => {
    process.env.PAYMENT_PROVIDER = "null";
    delete process.env.PAYMENT_PROVIDER_SECRET;
    const { NullPaymentProvider } = await import("../api/_lib/payments/nullProvider");
    const p = new NullPaymentProvider();
    expect(p.isConfigured()).toBe(false);
    await expect(
      p.createOrder({
        amount: 14900,
        currency: "EGP",
        reference: "ref",
        description: "d",
        customer: { id: "1", email: "a@b.c", name: "n" },
        returnUrl: "http://localhost",
      }),
    ).rejects.toMatchObject({ code: "PAYMENT_PROVIDER_NOT_CONFIGURED" });
  });

  it("MockProvider refuses to configure in production", async () => {
    process.env.PAYMENT_PROVIDER = "mock";
    process.env.PAYMENT_PROVIDER_SECRET = "sk_test_secret";
    process.env.PAYMENT_WEBHOOK_SECRET = "whsec";
    process.env.NODE_ENV = "production";
    const { MockPaymentProvider } = await import("../api/_lib/payments/mockProvider");
    const p = new MockPaymentProvider();
    expect(p.isConfigured()).toBe(false);

    process.env.NODE_ENV = "test";
    const p2 = new MockPaymentProvider();
    expect(p2.isConfigured()).toBe(true);
  });

  it("MockProvider verifies a correctly signed webhook and rejects tampering", async () => {
    process.env.PAYMENT_PROVIDER = "mock";
    process.env.PAYMENT_PROVIDER_SECRET = "sk_test_secret";
    process.env.PAYMENT_WEBHOOK_SECRET = "whsec";
    process.env.NODE_ENV = "test";
    const { MockPaymentProvider, mockSign } = await import("../api/_lib/payments/mockProvider");
    const p = new MockPaymentProvider();
    expect(p.isConfigured()).toBe(true);

    const body = JSON.stringify({
      reference: "ref-123",
      provider_reference: "prov-9",
      status: "paid",
      amount: 14900,
      currency: "EGP",
    });
    const sig = mockSign(body, "whsec");

    const good = await p.verifyWebhook(body, { "x-mr1-signature": sig } as Record<string, string | string[] | undefined>);
    expect(good.ok).toBe(true);
    expect(good.reference).toBe("ref-123");
    expect(good.status).toBe("paid");

    const bad = await p.verifyWebhook(body, { "x-mr1-signature": "deadbeef" } as Record<string, string | string[] | undefined>);
    expect(bad.ok).toBe(false);
    expect(bad.failureReason).toBe("bad_signature");
  });
});

describe("Rate limiting", () => {
  it("allows up to the limit then blocks", async () => {
    const { rateLimit } = await import("../api/_lib/ratelimit");
    const key = `test-${Math.random()}`;
    const r1 = await rateLimit(key, 2, 60);
    const r2 = await rateLimit(key, 2, 60);
    const r3 = await rateLimit(key, 2, 60);
    expect(r1.allowed).toBe(true);
    expect(r2.allowed).toBe(true);
    expect(r3.allowed).toBe(false);
  });
});

describe("Gemini prompt & normalization", () => {
  it("includes the student answers and the quality rules in the prompt", async () => {
    const { buildPrompt } = await import("../api/_lib/gemini");
    const prompt = buildPrompt({
      subjectName: "التاريخ",
      language: "ar",
      title: "الحضارة المصرية القديمة",
      questions: [{ id: "q1", code: "period", question_text: "الفترة الزمنية؟", field_type: "text", is_required: true } as never],
      answers: { period: "3000 ق.م" },
    });
    const all = prompt.system + prompt.user;
    expect(all).toContain("الحضارة المصرية القديمة");
    expect(all).toContain("الفترة الزمنية؟");
    expect(all).toContain("3000 ق.م");
    expect(prompt.system).toContain("لا تخترع");
  });

  it("normalizeContent keeps only allowed block types and drops empty blocks", async () => {
    const { normalizeContent } = await import("../api/_lib/gemini");
    const out = normalizeContent(
      {
        title: "بحث",
        language: "ar",
        sections: [
          {
            id: "s",
            title: "مقدمة",
            blocks: [
              { id: "a", type: "paragraph", text: "نص" },
              { id: "b", type: "script", text: "غير مسموح" },
              { id: "c", type: "paragraph", text: "" },
              { id: "d", type: "bullets", text: "", items: ["واحد", "", "اثنان"] },
            ],
          },
        ],
        references: ["مرجع 1", ""],
        notes: "ملاحظة",
        disclaimers: ["تنبيه"],
      },
      "ar",
    );
    expect(out.sections[0].blocks.map((b: { id: string }) => b.id)).toEqual(["a", "d"]);
    expect(out.sections[0].blocks[1].items).toEqual(["واحد", "اثنان"]);
    expect(out.references).toEqual(["مرجع 1"]);
    expect(out.disclaimers).toEqual(["تنبيه"]);
  });
});
