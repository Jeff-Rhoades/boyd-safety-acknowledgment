import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { confirmDone } from "../src/lib/done-confirm.ts";
import { doneEmailBody, doneEmailSubject, parseDoneParams } from "../src/lib/done.ts";
import { sendPlainTextToJeff } from "../src/lib/email.ts";
import { readFile } from "node:fs/promises";

const TOKEN = "abcdefghijklmnopqrstuvwx";
const originalEnv = { ...process.env };
const originalFetch = globalThis.fetch;

afterEach(() => {
  for (const key of Object.keys(process.env)) {
    if (!(key in originalEnv)) delete process.env[key];
  }
  Object.assign(process.env, originalEnv);
  globalThis.fetch = originalFetch;
});

describe("done confirmation params", () => {
  it("accepts the license reminder link fields", () => {
    const parsed = parseDoneParams({
      n: "Jane Doe",
      s: "License renewed - Apprentice #56630",
      t: TOKEN,
      k: "license",
      r: "56630|2026-12-30",
    });
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    assert.deepEqual(parsed.value, {
      name: "Jane Doe",
      subject: "License renewed - Apprentice #56630",
      token: TOKEN,
      kind: "license",
      reference: "56630|2026-12-30",
    });
  });

  it("rejects a token that is not 24 base64url characters", () => {
    assert.equal(parseDoneParams({ n: "Jane Doe", s: "License renewed", t: "short" }).ok, false);
    assert.equal(parseDoneParams({ n: "Jane Doe", s: "License renewed", t: "abcdefghijklmnopqrstuvw+" }).ok, false);
  });

  it("strips newlines from header fields and ignores a recipient on the link", () => {
    const parsed = parseDoneParams({
      n: "Jane\nDoe",
      s: "License renewed\r\nBcc: attacker@example.com",
      t: TOKEN,
      to: "attacker@example.com",
      email: "attacker@example.com",
    });
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    assert.equal(parsed.value.name, "Jane Doe");
    assert.equal(parsed.value.subject, "License renewed Bcc: attacker@example.com");
    assert.equal(doneEmailSubject(parsed.value), "Done confirmation: Jane Doe - License renewed Bcc: attacker@example.com");
    assert.equal("to" in parsed.value, false);
  });

  it("rejects names and tasks over the length limit", () => {
    assert.equal(parseDoneParams({ n: "A".repeat(121), s: "Task", t: TOKEN }).ok, false);
    assert.equal(parseDoneParams({ n: "Jane Doe", s: "B".repeat(161), t: TOKEN }).ok, false);
  });

  it("builds a plain body with one field per line in Central time", () => {
    const parsed = parseDoneParams({
      n: "Jane Doe",
      s: "License renewed - Apprentice #56630",
      t: TOKEN,
      k: "license",
      r: "56630|2026-12-30",
    });
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    const body = doneEmailBody(parsed.value, new Date("2026-12-30T22:46:00.000Z"));
    assert.equal(
      body,
      [
        "Name: Jane Doe",
        "Task: License renewed - Apprentice #56630",
        "Kind: license",
        "Reference: 56630|2026-12-30",
        `Token: ${TOKEN}`,
        "Confirmed at: 12/30/2026, 4:46:00 PM CST",
      ].join("\n"),
    );
  });
});

describe("done confirmation send", () => {
  it("emails Jeff only and does not attach a PDF", async () => {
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

    const result = await sendPlainTextToJeff({
      subject: "Done confirmation: Jane Doe - License renewed - Apprentice #56630",
      text: "Name: Jane Doe",
    });

    assert.equal(result.sent, true);
    assert.equal(captured?.url, "https://api.resend.com/emails");
    assert.equal(captured?.body.from, "Boyd Electric Acknowledgments <onboarding@resend.dev>");
    assert.deepEqual(captured?.body.to, ["jeff@boydoperations.com"]);
    assert.equal(captured?.body.subject, "Done confirmation: Jane Doe - License renewed - Apprentice #56630");
    assert.equal("attachments" in (captured?.body ?? {}), false);
  });

  it("returns a failed send without throwing", async () => {
    process.env.RESEND_API_KEY = "test-resend-key";
    globalThis.fetch = (async () => new Response("nope", { status: 500 })) as typeof fetch;
    const result = await sendPlainTextToJeff({ subject: "Done confirmation: Jane Doe - Task", text: "Name: Jane Doe" });
    assert.equal(result.sent, false);
    assert.match(result.error ?? "", /Resend rejected the message/);
  });
});

describe("confirmDone", () => {
  const fields = {
    name: "Jane Doe",
    subject: "License renewed - Apprentice #56630",
    token: TOKEN,
    kind: "license",
    reference: "56630|2026-12-30",
  };

  it("sends once, then suppresses a duplicate token", async () => {
    let sends = 0;
    let status: "new" | "sending" | "sent" = "new";
    const deps = {
      claim: async () => {
        if (status === "sent") return "already_sent" as const;
        if (status === "sending") return "in_progress" as const;
        status = "sending";
        return "claimed" as const;
      },
      markSent: async () => {
        status = "sent";
      },
      markFailed: async () => {
        status = "new";
      },
      send: async (input: { subject: string; text: string }) => {
        sends += 1;
        assert.equal(input.subject, "Done confirmation: Jane Doe - License renewed - Apprentice #56630");
        assert.match(input.text, /^Name: Jane Doe\nTask: License renewed - Apprentice #56630\n/);
        return { configured: true, sent: true };
      },
      now: () => new Date("2026-12-30T22:46:00.000Z"),
    };

    const first = await confirmDone(fields, deps);
    const second = await confirmDone(fields, deps);
    assert.equal(first.ok, true);
    assert.equal(second.ok, true);
    if (second.ok) assert.equal(second.alreadySent, true);
    assert.equal(sends, 1);
  });

  it("reports a failed send and allows a retry", async () => {
    let sends = 0;
    let failed = false;
    const deps = {
      claim: async () => "claimed" as const,
      markSent: async () => undefined,
      markFailed: async () => {
        failed = true;
      },
      send: async () => {
        sends += 1;
        return sends === 1
          ? { configured: true, sent: false, error: "Resend rejected the message (500): nope" }
          : { configured: true, sent: true };
      },
    };

    const first = await confirmDone(fields, deps);
    assert.equal(first.ok, false);
    if (!first.ok) assert.match(first.error, /Jeff was not notified/);
    assert.equal(failed, true);
    const second = await confirmDone(fields, deps);
    assert.equal(second.ok, true);
    assert.equal(sends, 2);
  });
});

describe("done API safe methods", () => {
  it("keeps GET and HEAD free of mail and database writes", async () => {
    const route = await readFile(new URL("../src/app/api/done/route.ts", import.meta.url), "utf8");
    const page = await readFile(new URL("../src/app/done/page.tsx", import.meta.url), "utf8");
    const getBlock = route.slice(route.indexOf("export async function GET"), route.indexOf("export async function POST"));
    assert.match(getBlock, /status: 405/);
    assert.equal(getBlock.includes("sendPlainTextToJeff"), false);
    assert.equal(getBlock.includes("claimDoneToken"), false);
    assert.equal(getBlock.includes("confirmDone"), false);
    assert.equal(page.includes("sendPlainTextToJeff"), false);
    assert.equal(page.includes("claimDoneToken"), false);
    assert.equal(page.includes("confirmDone"), false);
  });
});
