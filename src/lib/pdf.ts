import { readFile } from "node:fs/promises";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, PDFFont, PDFPage, rgb } from "pdf-lib";
import {
  ACKNOWLEDGMENTS,
  BRAND_RED,
  COMPANY_NAME,
  FOOTER_TAGLINE,
  FOOTER_TDLR,
  FORM_SUBTITLE,
  FORM_TITLE,
  HEADER_LINE,
  OFFICE_HEADING,
  formatChicagoTimestamp,
  formatMmDdYyyy,
} from "./form";

const PAGE_WIDTH = 612;
const PAGE_HEIGHT = 792;
const MARGIN = 36;
const RED = hex(BRAND_RED);
const INK = rgb(0.12, 0.12, 0.12);
const MUTED = rgb(0.32, 0.32, 0.32);
const LINE = rgb(0.55, 0.55, 0.55);
const OFFICE_BG = rgb(0.96, 0.94, 0.94);

export type PdfPayload = {
  employeeName: string;
  startDate: string;
  typedName: string;
  signedDate: string;
  signedAt: Date;
  signaturePng: Buffer;
};

export async function buildSignedPdf(payload: PdfPayload): Promise<Uint8Array> {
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
    y: PAGE_HEIGHT - 40,
    size: 16,
    font: bold,
    color: RED,
  });
  page.drawText("Handbook & Safety Acknowledgment", {
    x: MARGIN + logoWidth + 12,
    y: PAGE_HEIGHT - 56,
    size: 9,
    font: regular,
    color: MUTED,
  });

  let y = PAGE_HEIGHT - 78;
  y = drawWrapped(page, HEADER_LINE, MARGIN, y, PAGE_WIDTH - MARGIN * 2, regular, 7.5, MUTED, 10);
  y -= 8;
  page.drawLine({
    start: { x: MARGIN, y },
    end: { x: PAGE_WIDTH - MARGIN, y },
    thickness: 1.25,
    color: RED,
  });

  y -= 22;
  page.drawText(FORM_TITLE, { x: MARGIN, y, size: 15, font: bold, color: RED });
  y -= 16;
  page.drawText(FORM_SUBTITLE, { x: MARGIN, y, size: 10, font: italic, color: INK });

  y -= 22;
  y = drawLabeledValue(page, "Employee full legal name", payload.employeeName, MARGIN, y, regular, bold);
  y -= 16;
  y = drawLabeledValue(page, "Start date", formatMmDdYyyy(payload.startDate), MARGIN, y, regular, bold);

  y -= 20;
  page.drawText("Employee acknowledgments", { x: MARGIN, y, size: 10, font: bold, color: INK });
  y -= 8;

  for (const text of ACKNOWLEDGMENTS) {
    y -= 16;
    drawCheckbox(page, MARGIN, y - 1, true);
    y = drawWrapped(page, text, MARGIN + 16, y + 10, PAGE_WIDTH - MARGIN * 2 - 16, regular, 9, INK, 12);
  }

  y -= 18;
  page.drawText("Employee signature", { x: MARGIN, y, size: 10, font: bold, color: INK });
  y -= 8;
  const sigBoxHeight = 78;
  const sigBoxWidth = 280;
  page.drawRectangle({
    x: MARGIN,
    y: y - sigBoxHeight,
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
    y: y - sigBoxHeight + (sigBoxHeight - drawH) / 2,
    width: drawW,
    height: drawH,
  });

  const metaX = MARGIN + sigBoxWidth + 16;
  let metaY = y - 14;
  metaY = drawLabeledValue(page, "Typed full name", payload.typedName, metaX, metaY, regular, bold, 220);
  metaY -= 18;
  metaY = drawLabeledValue(page, "Date (MM/DD/YYYY)", formatMmDdYyyy(payload.signedDate), metaX, metaY, regular, bold, 220);
  metaY -= 18;
  page.drawText("Signed at", { x: metaX, y: metaY, size: 8, font: regular, color: MUTED });
  metaY -= 12;
  drawWrapped(page, formatChicagoTimestamp(payload.signedAt), metaX, metaY, 220, regular, 9, INK, 11);

  y = y - sigBoxHeight - 22;
  const officeTop = y;
  const officeHeight = 168;
  page.drawRectangle({
    x: MARGIN,
    y: officeTop - officeHeight,
    width: PAGE_WIDTH - MARGIN * 2,
    height: officeHeight,
    color: OFFICE_BG,
    borderColor: RED,
    borderWidth: 0.9,
  });
  let oy = officeTop - 16;
  page.drawText(OFFICE_HEADING, { x: MARGIN + 10, y: oy, size: 9, font: bold, color: RED });
  oy -= 18;
  oy = drawBlankField(page, "Employee Manual edition / revision date given", MARGIN + 10, oy, PAGE_WIDTH - MARGIN * 2 - 20, regular);
  oy -= 16;
  oy = drawBlankField(page, "Safety Program revision date given", MARGIN + 10, oy, PAGE_WIDTH - MARGIN * 2 - 20, regular);
  oy -= 18;
  page.drawText("Training date", { x: MARGIN + 10, y: oy, size: 8, font: bold, color: MUTED });
  page.drawText("Subject", { x: MARGIN + 150, y: oy, size: 8, font: bold, color: MUTED });
  page.drawText("Trained by", { x: MARGIN + 340, y: oy, size: 8, font: bold, color: MUTED });
  oy -= 4;
  for (let i = 0; i < 3; i += 1) {
    oy -= 16;
    drawUnderline(page, MARGIN + 10, oy, 120);
    drawUnderline(page, MARGIN + 150, oy, 170);
    drawUnderline(page, MARGIN + 340, oy, 190);
  }
  oy -= 20;
  page.drawText("Business representative (type full name)", {
    x: MARGIN + 10,
    y: oy,
    size: 8,
    font: regular,
    color: MUTED,
  });
  page.drawText("Date (MM/DD/YYYY)", {
    x: MARGIN + 340,
    y: oy,
    size: 8,
    font: regular,
    color: MUTED,
  });
  oy -= 14;
  drawUnderline(page, MARGIN + 10, oy, 300);
  drawUnderline(page, MARGIN + 340, oy, 190);

  const footerY = 28;
  page.drawLine({
    start: { x: MARGIN, y: 52 },
    end: { x: PAGE_WIDTH - MARGIN, y: 52 },
    thickness: 0.8,
    color: RED,
  });
  page.drawText(FOOTER_TAGLINE, {
    x: MARGIN,
    y: footerY + 12,
    size: 8,
    font: italic,
    color: RED,
  });
  drawWrapped(page, FOOTER_TDLR, MARGIN, footerY, PAGE_WIDTH - MARGIN * 2, regular, 6.5, MUTED, 8);

  pdf.setTitle(`${FORM_TITLE} — ${payload.employeeName}`);
  pdf.setAuthor(COMPANY_NAME);
  pdf.setSubject(FORM_SUBTITLE);
  pdf.setCreator(`${COMPANY_NAME} Handbook and Safety Acknowledgment`);
  return pdf.save();
}

function drawCheckbox(page: PDFPage, x: number, y: number, checked: boolean) {
  page.drawRectangle({
    x,
    y,
    width: 10,
    height: 10,
    borderColor: INK,
    borderWidth: 1,
    color: rgb(1, 1, 1),
  });
  if (!checked) return;
  page.drawLine({ start: { x: x + 2, y: y + 5 }, end: { x: x + 4.2, y: y + 2.2 }, thickness: 1.4, color: RED });
  page.drawLine({ start: { x: x + 4.2, y: y + 2.2 }, end: { x: x + 8.4, y: y + 8 }, thickness: 1.4, color: RED });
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

function drawBlankField(
  page: PDFPage,
  label: string,
  x: number,
  y: number,
  width: number,
  regular: PDFFont,
): number {
  page.drawText(label, { x, y, size: 8, font: regular, color: MUTED });
  drawUnderline(page, x, y - 12, width);
  return y - 12;
}

function drawUnderline(page: PDFPage, x: number, y: number, width: number) {
  page.drawLine({
    start: { x, y },
    end: { x: x + width, y },
    thickness: 0.7,
    color: LINE,
  });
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
