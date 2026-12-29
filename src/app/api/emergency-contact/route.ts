import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { sendSignedPdfToJeff, emailProviderConfigured } from "@/lib/email";
import { COMPANY_NAME, formatChicagoTimestamp, sanitizeFilenamePart } from "@/lib/form";
import { EMERGENCY_TITLE, validateEmergencyContact } from "@/lib/emergency";
import { buildEmergencyContactPdf } from "@/lib/emergency-pdf";
import { takeRateLimit } from "@/lib/rate-limit";
import { clientIp, isSameOriginBrowserRequest } from "@/lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isSameOriginBrowserRequest(request)) {
    return NextResponse.json({ error: "Submit this form from the emergency contact page." }, { status: 403 });
  }
  const ip = clientIp(request);
  if (!takeRateLimit(`emergency-contact:${ip}`, 8, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many submissions from this device. Try again later." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Submit the form as JSON." }, { status: 400 });
  }

  const parsed = validateEmergencyContact(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const signedAt = new Date();
  const pdfBytes = await buildEmergencyContactPdf({
    ...parsed.value,
  });
  const id = randomUUID();
  const filename = `Boyd-Electric-Emergency-Contact-Info-${sanitizeFilenamePart(parsed.value.employeeName)}.pdf`;

  await sql(
    `insert into emergency_contacts (
      id, employee_name, primary_name, primary_phone, primary_relation,
      secondary_name, secondary_phone, secondary_relation,
      signed_date, signed_at, signature_png, pdf_bytes, email_sent
    ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,false)`,
    [
      id,
      parsed.value.employeeName,
      parsed.value.primaryName,
      parsed.value.primaryPhone,
      parsed.value.primaryRelation,
      parsed.value.secondaryName,
      parsed.value.secondaryPhone,
      parsed.value.secondaryRelation,
      parsed.value.signedDate,
      signedAt.toISOString(),
      parsed.value.signaturePng,
      Buffer.from(pdfBytes),
    ],
  );

  const subject = `${EMERGENCY_TITLE} — ${parsed.value.employeeName}`;
  const text = [
    `A signed ${EMERGENCY_TITLE} form was submitted for ${COMPANY_NAME}.`,
    "",
    `Employee: ${parsed.value.employeeName}`,
    `Signed: ${formatChicagoTimestamp(signedAt)}`,
    "",
    "The signed PDF is attached.",
  ].join("\n");

  let email: Awaited<ReturnType<typeof sendSignedPdfToJeff>>;
  try {
    email = await sendSignedPdfToJeff({
      employeeName: parsed.value.employeeName,
      startDate: parsed.value.signedDate,
      signedAtLabel: formatChicagoTimestamp(signedAt),
      filename,
      pdfBytes,
      subject,
      text,
    });
  } catch {
    email = { configured: emailProviderConfigured(), sent: false, error: "Email send failed" };
  }

  try {
    await sql(
      "update emergency_contacts set email_sent = $2, email_error = $3 where id = $1",
      [id, email.sent, email.sent ? null : "Email send failed"],
    );
  } catch {
    // The signed PDF is already stored; a status update must not hide the confirmation.
  }

  return NextResponse.json({
    id,
    filename,
    title: EMERGENCY_TITLE,
    emailed: email.sent,
    emailConfigured: email.configured || emailProviderConfigured(),
    pdfBase64: Buffer.from(pdfBytes).toString("base64"),
  });
}
