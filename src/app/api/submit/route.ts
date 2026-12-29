import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { sendSignedPdfToJeff, emailProviderConfigured } from "@/lib/email";
import { FORM_TITLE, formatChicagoTimestamp, sanitizeFilenamePart } from "@/lib/form";
import { buildSignedPdf } from "@/lib/pdf";
import { takeRateLimit } from "@/lib/rate-limit";
import { clientIp, isSameOriginBrowserRequest, validateSubmission } from "@/lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isSameOriginBrowserRequest(request)) {
    return NextResponse.json({ error: "Submit this form from the acknowledgment page." }, { status: 403 });
  }
  const ip = clientIp(request);
  if (!takeRateLimit(`submit:${ip}`, 8, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many submissions from this device. Try again later." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Submit the form as JSON." }, { status: 400 });
  }

  const parsed = validateSubmission(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const signedAt = new Date();
  const pdfBytes = await buildSignedPdf({
    ...parsed.value,
    signedAt,
  });
  const id = randomUUID();
  const filename = `Boyd-Electric-Handbook-Safety-Acknowledgment-${sanitizeFilenamePart(parsed.value.employeeName)}.pdf`;

  await sql(
    `insert into acknowledgments (
      id, employee_name, start_date, typed_name, signed_date, signed_at,
      ack_manual, ack_safety, ack_orientation, signature_png, pdf_bytes, email_sent
    ) values ($1,$2,$3,$4,$5,$6,true,true,true,$7,$8,false)`,
    [
      id,
      parsed.value.employeeName,
      parsed.value.startDate,
      parsed.value.typedName,
      parsed.value.signedDate,
      signedAt.toISOString(),
      parsed.value.signaturePng,
      Buffer.from(pdfBytes),
    ],
  );

  let email: Awaited<ReturnType<typeof sendSignedPdfToJeff>>;
  try {
    email = await sendSignedPdfToJeff({
      employeeName: parsed.value.employeeName,
      startDate: parsed.value.startDate,
      signedAtLabel: formatChicagoTimestamp(signedAt),
      filename,
      pdfBytes,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Email send failed";
    email = { configured: emailProviderConfigured(), sent: false, error: message.slice(0, 300) };
  }

  try {
    await sql(
      "update acknowledgments set email_sent = $2, email_error = $3 where id = $1",
      [id, email.sent, email.error ?? null],
    );
  } catch {
    // The signed PDF is already stored; a status update must not hide the confirmation.
  }

  return NextResponse.json({
    id,
    filename,
    title: FORM_TITLE,
    emailed: email.sent,
    emailConfigured: email.configured || emailProviderConfigured(),
    pdfBase64: Buffer.from(pdfBytes).toString("base64"),
  });
}
