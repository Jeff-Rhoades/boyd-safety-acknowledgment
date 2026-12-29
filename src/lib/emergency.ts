export const EMERGENCY_TITLE = "Emergency Contact Info";
export const EMERGENCY_INTRO =
  "In the event you are injured and/or rendered unconscious, these are the contacts we will notify";
export const EMERGENCY_HEADER_LINE =
  "2430 Chandler Dr., Rowlett, TX 75088 Ph 214-287-4528 www.BoydOperations.com";
export const EMERGENCY_LICENSE_LINE = "Boyd Electric TECL 34094 Page 1 of 1";

const MAX_NAME = 120;
const MAX_RELATION = 60;
const MAX_PHONE = 32;

export type EmergencyContactInput = {
  employeeName: string;
  primaryName: string;
  primaryPhone: string;
  primaryRelation: string;
  secondaryName: string;
  secondaryPhone: string;
  secondaryRelation: string;
  signatureDataUrl: string;
  signedDate: string;
};

export type ValidEmergencyContact = {
  employeeName: string;
  primaryName: string;
  primaryPhone: string;
  primaryRelation: string;
  secondaryName: string | null;
  secondaryPhone: string | null;
  secondaryRelation: string | null;
  signedDate: string;
  signaturePng: Buffer;
};

export function validateEmergencyContact(
  body: unknown,
): { ok: true; value: ValidEmergencyContact } | { ok: false; error: string } {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Submit the form as JSON." };
  }
  const input = body as Partial<EmergencyContactInput>;
  const employeeName = cleanName(input.employeeName);
  if (!employeeName) {
    return { ok: false, error: "Enter the employee full name." };
  }
  const primaryName = cleanName(input.primaryName);
  if (!primaryName) {
    return { ok: false, error: "Enter the primary contact name." };
  }
  const primaryPhone = cleanPhone(input.primaryPhone);
  if (!primaryPhone) {
    return { ok: false, error: "Enter a valid primary contact phone." };
  }
  const primaryRelation = cleanRelation(input.primaryRelation);
  if (!primaryRelation) {
    return { ok: false, error: "Enter the primary contact relation." };
  }

  const secondaryNameRaw = typeof input.secondaryName === "string" ? input.secondaryName.trim() : "";
  const secondaryPhoneRaw = typeof input.secondaryPhone === "string" ? input.secondaryPhone.trim() : "";
  const secondaryRelationRaw = typeof input.secondaryRelation === "string" ? input.secondaryRelation.trim() : "";
  const secondaryStarted = Boolean(secondaryNameRaw || secondaryPhoneRaw || secondaryRelationRaw);
  let secondaryName: string | null = null;
  let secondaryPhone: string | null = null;
  let secondaryRelation: string | null = null;
  if (secondaryStarted) {
    secondaryName = cleanName(input.secondaryName);
    if (!secondaryName) {
      return { ok: false, error: "Enter the secondary contact name, or leave all secondary fields blank." };
    }
    secondaryPhone = cleanPhone(input.secondaryPhone);
    if (!secondaryPhone) {
      return { ok: false, error: "Enter a valid secondary contact phone, or leave all secondary fields blank." };
    }
    secondaryRelation = cleanRelation(input.secondaryRelation);
    if (!secondaryRelation) {
      return { ok: false, error: "Enter the secondary contact relation, or leave all secondary fields blank." };
    }
  }

  const signedDate = typeof input.signedDate === "string" ? parseIsoDate(input.signedDate) : null;
  if (!signedDate) {
    return { ok: false, error: "Enter a valid signing date." };
  }
  const signature = decodeSignature(input.signatureDataUrl);
  if (!signature.ok) return signature;

  return {
    ok: true,
    value: {
      employeeName,
      primaryName,
      primaryPhone,
      primaryRelation,
      secondaryName,
      secondaryPhone,
      secondaryRelation,
      signedDate,
      signaturePng: signature.png,
    },
  };
}

export function cleanPhone(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const phone = value.replace(/\s+/g, " ").trim();
  if (!phone || phone.length > MAX_PHONE) return null;
  if (!/^[+\d().\-\s]+$/.test(phone)) return null;
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10) return phone;
  if (digits.length === 11 && digits.startsWith("1")) return phone;
  if (digits.length >= 10 && digits.length <= 15) return phone;
  return null;
}

function cleanName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.replace(/\s+/g, " ").trim();
  if (name.length < 2 || name.length > MAX_NAME) return null;
  if (/[\u0000-\u001F\u007F]/.test(name)) return null;
  return name;
}

function cleanRelation(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const relation = value.replace(/\s+/g, " ").trim();
  if (relation.length < 2 || relation.length > MAX_RELATION) return null;
  if (/[\u0000-\u001F\u007F]/.test(relation)) return null;
  return relation;
}

function parseIsoDate(value: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return null;
  }
  return `${match[1]}-${match[2]}-${match[3]}`;
}

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const MAX_SIGNATURE_BYTES = 450_000;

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
