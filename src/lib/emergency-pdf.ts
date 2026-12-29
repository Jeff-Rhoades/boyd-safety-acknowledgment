import { readFile } from "node:fs/promises";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, PDFFont, PDFPage, rgb } from "pdf-lib";
import { BRAND_RED, COMPANY_NAME, FOOTER_TDLR, formatMmDdYyyy } from "./form";
import {
  EMERGENCY_HEADER_LINE,
  EMERGENCY_INTRO,
  EMERGENCY_LICENSE_LINE,
  EMERGENCY_TITLE,
} from "./emergency";

const PAGE_WIDTH = 612;
const PAGE_HEIGHT = 792;
const MARGIN = 36;
const RED = hex(BRAND_RED);
const INK = rgb(0.12, 0.12, 0.12);
const MUTED = rgb(0.32, 0.32, 0.32);
const LINE = rgb(0.55, 0.55, 0.55);

export type EmergencyPdfPayload = {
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

export async function buildEmergencyContactPdf(payload: EmergencyPdfPayload): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const regular = await pdf.embedFont(await readFont("LiberationSans-Regular.ttf"), { subset: true });
  const bold = await pdf.embedFont(await readFont("LiberationSans-Bold.ttf"), { subset: true });
  const italic = await pdf.embedFont(await readFont("LiberationSans-Italic.ttf"), { subset: true });
  const logo = await pdf.embedPng(await readFile(assetPath("public", "boyd-electric-logo.png")));
  const signature = await pdf.embedPng(payload.signaturePng);

  const page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  page.drawRectangle({ x: 0, y: PAGE_HEIGHT - 10, width: PAGE_WIDTH, height: 10, color: RED });

  const logoHeight = 46;
  const logoWidth = (logo.width / logo.height) * logoHeight;
  page.drawImage(logo, {
    x: MARGIN,
    y: PAGE_HEIGHT - 64,
    width: logoWidth,
    height: logoHeight,
  });

  page.drawText(COMPANY_NAME.toUpperCase(), {
    x: MARGIN + logoWidth + 12,
    y: PAGE_HEIGHT - 38,
    size: 16,
    font: bold,
    color: RED,
  });
  page.drawText(EMERGENCY_LICENSE_LINE, {
    x: MARGIN + logoWidth + 12,
    y: PAGE_HEIGHT - 54,
    size: 8,
    font: regular,
    color: MUTED,
  });

  let y = PAGE_HEIGHT - 78;
  y = drawWrapped(page, EMERGENCY_HEADER_LINE, MARGIN, y, PAGE_WIDTH - MARGIN * 2, regular, 8, MUTED, 11);
  y -= 8;
  page.drawLine({
    start: { x: MARGIN, y },
    end: { x: PAGE_WIDTH - MARGIN, y },
    thickness: 1.25,
    color: RED,
  });

  y -= 24;
  page.drawText(EMERGENCY_TITLE, { x: MARGIN, y, size: 16, font: bold, color: RED });
  y -= 16;
  y = drawWrapped(page, EMERGENCY_INTRO, MARGIN, y, PAGE_WIDTH - MARGIN * 2, italic, 10, INK, 13);

  y -= 22;
  y = drawLabeledValue(page, "Employee Full Name", payload.employeeName, MARGIN, y, regular, bold);

  y -= 24;
  page.drawText("Primary Contact", { x: MARGIN, y, size: 11, font: bold, color: INK });
  y -= 18;
  y = drawContactRow(
    page,
    payload.primaryName,
    payload.primaryPhone,
    payload.primaryRelation,
    y,
    regular,
    bold,
  );

  y -= 24;
  page.drawText("Secondary Contact", { x: MARGIN, y, size: 11, font: bold, color: INK });
  y -= 18;
  y = drawContactRow(
    page,
    payload.secondaryName ?? "",
    payload.secondaryPhone ?? "",
    payload.secondaryRelation ?? "",
    y,
    regular,
    bold,
  );

  y -= 28;
  page.drawText("Employee Signature", { x: MARGIN, y, size: 8, font: regular, color: MUTED });
  page.drawText("Date", { x: MARGIN + 340, y, size: 8, font: regular, color: MUTED });
  const sigBoxHeight = 78;
  const sigBoxWidth = 300;
  page.drawRectangle({
    x: MARGIN,
    y: y - 12 - sigBoxHeight,
    width: sigBoxWidth,
    height: sigBoxHeight,
    borderColor: LINE,
    borderWidth: 0.8,
    color: rgb(1, 1, 1),
  });
  const sigPad = 6;
  const maxW = sigBoxWidth - sigPad * 2;
  const maxH = sigBoxHeight - sigPad * 2;
  const scale = Math.min(maxW / signature.width, maxH / signature.height);
  const drawW = signature.width * scale;
  const drawH = signature.height * scale;
  page.drawImage(signature, {
    x: MARGIN + (sigBoxWidth - drawW) / 2,
    y: y - 12 - sigBoxHeight + (sigBoxHeight - drawH) / 2,
    width: drawW,
    height: drawH,
  });
  page.drawText(formatMmDdYyyy(payload.signedDate), {
    x: MARGIN + 340,
    y: y - 36,
    size: 12,
    font: bold,
    color: INK,
  });
  page.drawLine({
    start: { x: MARGIN + 340, y: y - 42 },
    end: { x: PAGE_WIDTH - MARGIN, y: y - 42 },
    thickness: 0.6,
    color: LINE,
  });

  page.drawLine({
    start: { x: MARGIN, y: 52 },
    end: { x: PAGE_WIDTH - MARGIN, y: 52 },
    thickness: 0.8,
    color: RED,
  });
  drawWrapped(page, FOOTER_TDLR, MARGIN, 36, PAGE_WIDTH - MARGIN * 2, regular, 6.5, MUTED, 8);

  pdf.setTitle(`${EMERGENCY_TITLE} — ${payload.employeeName}`);
  pdf.setAuthor(COMPANY_NAME);
  pdf.setSubject(EMERGENCY_INTRO);
  pdf.setCreator(`${COMPANY_NAME} Emergency Contact Info`);
  return pdf.save();
}

function drawContactRow(
  page: PDFPage,
  name: string,
  phone: string,
  relation: string,
  y: number,
  regular: PDFFont,
  bold: PDFFont,
): number {
  const gap = 12;
  const width = (PAGE_WIDTH - MARGIN * 2 - gap * 2) / 3;
  drawLabeledValue(page, "Name", name, MARGIN, y, regular, bold, width);
  drawLabeledValue(page, "Contact Phone", phone, MARGIN + width + gap, y, regular, bold, width);
  return drawLabeledValue(page, "Relation", relation, MARGIN + (width + gap) * 2, y, regular, bold, width);
}

function drawLabeledValue(
  page: PDFPage,
  label: string,
  value: string,
  x: number,
  y: number,
  regular: PDFFont,
  bold: PDFFont,
  width = PAGE_WIDTH - MARGIN * 2,
): number {
  page.drawText(label, { x, y, size: 8, font: regular, color: MUTED });
  const valueY = y - 13;
  page.drawText(clip(value, bold, 11, width), { x, y: valueY, size: 11, font: bold, color: INK });
  page.drawLine({
    start: { x, y: valueY - 3 },
    end: { x: x + width, y: valueY - 3 },
    thickness: 0.6,
    color: LINE,
  });
  return valueY - 3;
}

function drawWrapped(
  page: PDFPage,
  text: string,
  x: number,
  y: number,
  width: number,
  font: PDFFont,
  size: number,
  color: ReturnType<typeof rgb>,
  lineHeight: number,
): number {
  const words = text.split(/\s+/);
  let line = "";
  let cursor = y;
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(next, size) <= width) {
      line = next;
    } else {
      if (line) {
        page.drawText(line, { x, y: cursor, size, font, color });
        cursor -= lineHeight;
      }
      line = word;
    }
  }
  if (line) {
    page.drawText(line, { x, y: cursor, size, font, color });
    cursor -= lineHeight;
  }
  return cursor;
}

function clip(text: string, font: PDFFont, size: number, width: number): string {
  if (!text) return "";
  if (font.widthOfTextAtSize(text, size) <= width) return text;
  let value = text;
  while (value.length > 1 && font.widthOfTextAtSize(`${value}…`, size) > width) {
    value = value.slice(0, -1);
  }
  return `${value}…`;
}

function hex(value: string) {
  const n = value.replace("#", "");
  return rgb(parseInt(n.slice(0, 2), 16) / 255, parseInt(n.slice(2, 4), 16) / 255, parseInt(n.slice(4, 6), 16) / 255);
}

function assetPath(...parts: string[]) {
  return path.join(process.cwd(), ...parts);
}

async function readFont(name: string) {
  return readFile(assetPath("fonts", name));
}
