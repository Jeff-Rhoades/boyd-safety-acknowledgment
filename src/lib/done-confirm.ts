import type { EmailResult } from "./email";
import { DONE_SUCCESS_MESSAGE, doneEmailBody, doneEmailSubject, type DoneFields } from "./done";

export type DoneClaim = "claimed" | "already_sent" | "in_progress";

export type DoneConfirmDeps = {
  claim: (fields: DoneFields) => Promise<DoneClaim>;
  markSent: (token: string) => Promise<void>;
  markFailed: (token: string, error: string) => Promise<void>;
  send: (input: { subject: string; text: string }) => Promise<EmailResult>;
  now?: () => Date;
};

export type DoneConfirmResult =
  | { ok: true; message: string; alreadySent: boolean }
  | { ok: false; error: string; status: number };

export async function confirmDone(fields: DoneFields, deps: DoneConfirmDeps): Promise<DoneConfirmResult> {
  const claim = await deps.claim(fields);
  if (claim === "already_sent") {
    return { ok: true, message: DONE_SUCCESS_MESSAGE, alreadySent: true };
  }
  if (claim === "in_progress") {
    return { ok: false, error: "This confirmation is already being sent. Wait a moment and try again.", status: 409 };
  }

  const confirmedAt = deps.now?.() ?? new Date();
  const subject = doneEmailSubject(fields);
  const text = doneEmailBody(fields, confirmedAt);
  const email = await deps.send({ subject, text });

  if (!email.configured) {
    await deps.markFailed(fields.token, "Email is not configured");
    return { ok: false, error: "Email is not configured, so Jeff was not notified.", status: 503 };
  }
  if (!email.sent) {
    const detail = email.error?.trim() || "Email send failed";
    await deps.markFailed(fields.token, detail);
    return { ok: false, error: `Jeff was not notified. ${detail}`, status: 502 };
  }

  await deps.markSent(fields.token);
  return { ok: true, message: DONE_SUCCESS_MESSAGE, alreadySent: false };
}
