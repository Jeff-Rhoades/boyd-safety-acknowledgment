import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  emailProviderConfigured,
  resendFromAddress,
  resendRecipientAddress,
  sendSignedPdfToJeff,
} from "../src/lib/email.ts";
import { JEFF_EMAIL } from "../src/lib/form.ts";

const originalEnv = { ...process.env };
const originalFetch = globalThis.fetch;

afterEach(() => {
  for (const key of Object.keys(process.env)) {
    if (!(key in originalEnv)) delete process.env[key];
  }
  Object.assign(process.env, originalEnv);
  globalThis.fetch = originalFetch;
});

describe("Resend sender", () => {
  it("uses Resend's shared sender when ACK_EMAIL_FROM is unset", () => {
    delete process.env.ACK_EMAIL_FROM;
    assert.equal(resendFromAddress(), "Boyd Electric Acknowledgments <onboarding@resend.dev>");
  });

  it("keeps ACK_EMAIL_FROM as an optional override", () => {
    process.env.ACK_EMAIL_FROM = "Office <office@example.com>";
    assert.equal(resendFromAddress(), "Office <office@example.com>");
  });

  it("sends Resend the lowercase mailbox while the display address stays mixed case", () => {
    assert.equal(JEFF_EMAIL, "Jeff@BoydOperations.com");
    assert.equal(resendRecipientAddress(), "jeff@boydoperations.com");
  });

  it("treats RESEND_API_KEY alone as configured email", () => {
    process.env.RESEND_API_KEY = "test-resend-key";
    delete process.env.SMTP_HOST;
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;
    assert.equal(emailProviderConfigured(), true);
  });
});

describe("sendSignedPdfToJeff", () => {
  it("posts to Resend with the shared sender and the existing recipient", async () => {
    process.env.RESEND_API_KEY = "test-resend-key";
    delete process.env.ACK_EMAIL_FROM;
    let captured: { url: string; body: Record<string, unknown> } | undefined;
    globalThis.fetch = (async (url, init) => {
      captured = {
        url: String(url),
        body: JSON.parse(String(init?.body)) as Record<string, unknown>,
      };
      return new Response(JSON.stringify({ id: "email_test" }), { status: 200 });
    }) as typeof fetch;

    const result = await sendSignedPdfToJeff({
      employeeName: "Test Employee",
      startDate: "2027-01-15",
      signedAtLabel: "12/29/2026 8:00 AM",
      filename: "ack.pdf",
      pdfBytes: new Uint8Array([1, 2, 3]),
    });

    assert.equal(result.sent, true);
    assert.equal(captured?.url, "https://api.resend.com/emails");
    assert.equal(captured?.body.from, "Boyd Electric Acknowledgments <onboarding@resend.dev>");
    assert.deepEqual(captured?.body.to, ["jeff@boydoperations.com"]);
  });

  it("returns a failed send without throwing so the signed PDF can still be saved", async () => {
    process.env.RESEND_API_KEY = "test-resend-key";
    delete process.env.ACK_EMAIL_FROM;
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ message: "The boydoperations.com domain is not verified." }), {
        status: 403,
      })) as typeof fetch;

    const result = await sendSignedPdfToJeff({
      employeeName: "Test Employee",
      startDate: "2027-01-15",
      signedAtLabel: "12/29/2026 8:00 AM",
      filename: "ack.pdf",
      pdfBytes: new Uint8Array([1, 2, 3]),
    });

    assert.equal(result.configured, true);
    assert.equal(result.sent, false);
    assert.match(result.error ?? "", /Resend rejected the message/);
  });
});
