import { parseFlexibleDate } from "./form";

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const MAX_SIGNATURE_BYTES = 450_000;
const MAX_NAME = 120;

export type SubmissionInput = {
  employeeName: string;
  startDate: string;
  ackManual: boolean;
  ackSafety: boolean;
  ackOrientation: boolean;
  signatureDataUrl: string;
  typedName: string;
  signedDate: string;
};

export type ValidSubmission = {
  employeeName: string;
  startDate: string;
  typedName: string;
  signedDate: string;
  signaturePng: Buffer;
};

export function validateSubmission(body: unknown): { ok: true; value: ValidSubmission } | { ok: false; error: string } {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Submit the form as JSON." };
  }
  const input = body as Partial<SubmissionInput>;
  const employeeName = cleanName(input.employeeName);
  if (!employeeName) {
    return { ok: false, error: "Enter the employee full legal name." };
  }
  const startDate = typeof input.startDate === "string" ? parseFlexibleDate(input.startDate) : null;
  if (!startDate) {
    return { ok: false, error: "Enter a valid start date." };
  }
  if (input.ackManual !== true || input.ackSafety !== true || input.ackOrientation !== true) {
    return { ok: false, error: "Check all three acknowledgments before signing." };
  }
  const typedName = cleanName(input.typedName);
  if (!typedName) {
    return { ok: false, error: "Type your full name to confirm the signature." };
  }
  if (typedName.toLowerCase() !== employeeName.toLowerCase()) {
    return { ok: false, error: "The typed confirmation name must match the employee full legal name." };
  }
  const signedDate = typeof input.signedDate === "string" ? parseFlexibleDate(input.signedDate) : null;
  if (!signedDate) {
    return { ok: false, error: "Enter a valid signing date." };
  }
  const signature = decodeSignature(input.signatureDataUrl);
  if (!signature.ok) return signature;
  return {
    ok: true,
    value: {
      employeeName,
      startDate,
      typedName,
      signedDate,
      signaturePng: signature.png,
    },
  };
}

function cleanName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.replace(/\s+/g, " ").trim();
  if (name.length < 2 || name.length > MAX_NAME) return null;
  if (/[\u0000-\u001F\u007F]/.test(name)) return null;
  return name;
}

function decodeSignature(value: unknown): { ok: true; png: Buffer } | { ok: false; error: string } {
  if (typeof value !== "string" || !value.startsWith("data:image/png;base64,")) {
    return { ok: false, error: "Sign on the screen before submitting." };
  }
  const b64 = value.slice("data:image/png;base64,".length);
  if (b64.length > MAX_SIGNATURE_BYTES * 1.4) {
    return { ok: false, error: "The signature image is too large. Clear it and sign again." };
  }
  let png: Buffer;
  try {
    png = Buffer.from(b64, "base64");
  } catch {
    return { ok: false, error: "The signature could not be read. Clear it and sign again." };
  }
  if (png.length < 80 || png.length > MAX_SIGNATURE_BYTES || !png.subarray(0, 8).equals(PNG_MAGIC)) {
    return { ok: false, error: "Sign on the screen before submitting." };
  }
  return { ok: true, png };
}

export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const hops = forwarded
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
    const nearest = hops[hops.length - 1];
    if (nearest) return nearest.slice(0, 80);
  }
  return request.headers.get("x-real-ip")?.trim().slice(0, 80) || "unknown";
}

export function isSameOriginBrowserRequest(request: Request): boolean {
  const site = request.headers.get("sec-fetch-site");
  if (site === "same-origin" || site === "none") return true;
  if (site) return false;
  const origin = request.headers.get("origin");
  return Boolean(origin);
}
