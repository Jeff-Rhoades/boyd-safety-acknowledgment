import { formatChicagoTimestamp } from "./form";

export const DONE_SUCCESS_MESSAGE = "Thanks, Jeff has been notified.";
export const DONE_TOKEN_PATTERN = /^[A-Za-z0-9_-]{24}$/;

const MAX_NAME = 120;
const MAX_SUBJECT = 160;
const MAX_KIND = 40;
const MAX_REFERENCE = 80;

export type DoneFields = {
  name: string;
  subject: string;
  token: string;
  kind: string;
  reference: string;
};

export type DoneParseResult = { ok: true; value: DoneFields } | { ok: false; error: string };

export function parseDoneParams(input: unknown): DoneParseResult {
  if (!input || typeof input !== "object") {
    return { ok: false, error: "This confirmation link is missing required details." };
  }
  const source = input as Record<string, unknown>;
  const name = cleanField(firstValue(source.n), MAX_NAME);
  const subject = cleanField(firstValue(source.s), MAX_SUBJECT);
  const token = firstValue(source.t).trim();
  const kindRaw = firstValue(source.k);
  const referenceRaw = firstValue(source.r);

  if (!name) return { ok: false, error: "This confirmation link is missing the employee name." };
  if (name.length > MAX_NAME) return { ok: false, error: "The employee name on this link is too long." };
  if (!subject) return { ok: false, error: "This confirmation link is missing the task." };
  if (subject.length > MAX_SUBJECT) return { ok: false, error: "The task on this link is too long." };
  if (!DONE_TOKEN_PATTERN.test(token)) {
    return { ok: false, error: "This confirmation link is missing a valid token." };
  }

  const kind = cleanField(kindRaw, MAX_KIND);
  if (kind.length > MAX_KIND) return { ok: false, error: "The kind on this link is too long." };
  const reference = cleanField(referenceRaw, MAX_REFERENCE);
  if (reference.length > MAX_REFERENCE) return { ok: false, error: "The reference on this link is too long." };

  return { ok: true, value: { name, subject, token, kind, reference } };
}

export function doneEmailSubject(fields: DoneFields): string {
  return `Done confirmation: ${fields.name} - ${fields.subject}`;
}

export function doneEmailBody(fields: DoneFields, confirmedAt: Date): string {
  return [
    `Name: ${fields.name}`,
    `Task: ${fields.subject}`,
    `Kind: ${fields.kind}`,
    `Reference: ${fields.reference}`,
    `Token: ${fields.token}`,
    `Confirmed at: ${formatChicagoTimestamp(confirmedAt)}`,
  ].join("\n");
}

function firstValue(value: unknown): string {
  if (Array.isArray(value)) return typeof value[0] === "string" ? value[0] : "";
  return typeof value === "string" ? value : "";
}

function cleanField(value: string, max: number): string {
  const cleaned = value
    .replace(/[\u0000-\u001F\u007F\u2028\u2029]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned.length > max ? cleaned.slice(0, max + 1) : cleaned;
}
