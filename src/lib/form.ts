export const COMPANY_NAME = "Boyd Electric";
export const BRAND_RED = "#A6192E";
export const HEADER_LINE =
  "2430 Chandler Dr. • Rowlett, TX 75088 • (214) 287-4528 x1 • Info@BoydOperations.com • www.BoydOperations.com";
export const FORM_TITLE = "Handbook and Safety Acknowledgment";
export const FORM_SUBTITLE = "Employee Manual, Safety Program and Safety Orientation";
export const ACKNOWLEDGMENTS = [
  "I have received the Boyd Electric Employee Manual. I have read and agree to abide by this Employee Manual.",
  "I have received a copy of Boyd Electric's written Safety Program.",
  "I have received the New Hire Safety Orientation and Stop Work Authority training before my first job.",
] as const;
export const OFFICE_HEADING = "COMPLETED BY BOYD ELECTRIC (NOT THE EMPLOYEE)";
export const FOOTER_TAGLINE = "Build durable, high-trust relationships for a lifetime.";
export const FOOTER_TDLR =
  "Regulated by the Texas Department of Licensing and Regulation, P.O. Box 12157, Austin, Texas 78711, 1-800-803-9202, 512-463-6599; website: www.tdlr.texas.gov";
export const JEFF_EMAIL = "Jeff@BoydOperations.com";
export const TIME_ZONE = "America/Chicago";

export function chicagoTodayIso(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function formatMmDdYyyy(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  return `${match[2]}/${match[3]}/${match[1]}`;
}

export function parseFlexibleDate(value: string): string | null {
  const trimmed = value.trim();
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (iso) {
    return isValidYmd(iso[1], iso[2], iso[3]) ? `${iso[1]}-${iso[2]}-${iso[3]}` : null;
  }
  const us = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmed);
  if (us) {
    const month = us[1].padStart(2, "0");
    const day = us[2].padStart(2, "0");
    return isValidYmd(us[3], month, day) ? `${us[3]}-${month}-${day}` : null;
  }
  return null;
}

function isValidYmd(year: string, month: string, day: string): boolean {
  const y = Number(year);
  const m = Number(month);
  const d = Number(day);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

export function formatChicagoTimestamp(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    month: "2-digit",
    day: "2-digit",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
    timeZoneName: "short",
  }).format(date);
}

export function sanitizeFilenamePart(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 60) || "Employee";
}
