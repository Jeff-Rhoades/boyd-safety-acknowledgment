import nodemailer from "nodemailer";
import { COMPANY_NAME, FORM_TITLE, JEFF_EMAIL, formatMmDdYyyy } from "./form";

export type EmailResult = {
  configured: boolean;
  sent: boolean;
  error?: string;
};

export function emailProviderConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim() || smtpConfigured());
}

export async function sendPlainTextToJeff(input: { subject: string; text: string }): Promise<EmailResult> {
  if (!emailProviderConfigured()) {
    return { configured: false, sent: false };
  }

  try {
    if (process.env.RESEND_API_KEY?.trim()) {
      await sendWithResend({ subject: input.subject, text: input.text });
    } else {
      await sendWithSmtp({ subject: input.subject, text: input.text });
    }
    return { configured: true, sent: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Email send failed";
    return { configured: true, sent: false, error: message.slice(0, 300) };
  }
}

export async function sendSignedPdfToJeff(input: {
  employeeName: string;
  startDate: string;
  signedAtLabel: string;
  filename: string;
  pdfBytes: Uint8Array;
  subject?: string;
  text?: string;
}): Promise<EmailResult> {
  if (!emailProviderConfigured()) {
    return { configured: false, sent: false };
  }

  const subject = input.subject ?? `${FORM_TITLE} — ${input.employeeName}`;
  const text =
    input.text ??
    [
      `A signed ${FORM_TITLE} was submitted for ${COMPANY_NAME}.`,
      "",
      `Employee: ${input.employeeName}`,
      `Start date: ${formatMmDdYyyy(input.startDate)}`,
      `Signed: ${input.signedAtLabel}`,
      "",
      "The signed PDF is attached. The office-use section is blank for Boyd Electric to complete.",
    ].join("\n");

  try {
    if (process.env.RESEND_API_KEY?.trim()) {
      await sendWithResend({ subject, text, filename: input.filename, pdfBytes: input.pdfBytes });
    } else {
      await sendWithSmtp({ subject, text, filename: input.filename, pdfBytes: input.pdfBytes });
    }
    return { configured: true, sent: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Email send failed";
    return { configured: true, sent: false, error: message.slice(0, 300) };
  }
}

function smtpConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST?.trim() && process.env.SMTP_USER?.trim() && process.env.SMTP_PASS?.trim());
}

/** Resend shared sender when no verified domain is configured. Docs: from onboarding@resend.dev, to the account owner. */
export const RESEND_SHARED_FROM = `${COMPANY_NAME} Acknowledgments <onboarding@resend.dev>`;

export function resendFromAddress(): string {
  return process.env.ACK_EMAIL_FROM?.trim() || RESEND_SHARED_FROM;
}

/** Resend testing-mode compares the recipient to the account email; send the lowercase mailbox. */
export function resendRecipientAddress(): string {
  return JEFF_EMAIL.toLowerCase();
}

function smtpFromAddress(): string {
  return process.env.ACK_EMAIL_FROM?.trim() || `${COMPANY_NAME} Acknowledgments <noreply@boydoperations.com>`;
}

async function sendWithResend(input: {
  subject: string;
  text: string;
  filename?: string;
  pdfBytes?: Uint8Array;
}) {
  const payload: Record<string, unknown> = {
    from: resendFromAddress(),
    to: [resendRecipientAddress()],
    subject: input.subject,
    text: input.text,
  };
  if (input.filename && input.pdfBytes) {
    payload.attachments = [
      {
        filename: input.filename,
        content: Buffer.from(input.pdfBytes).toString("base64"),
      },
    ];
  }
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY!.trim()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Resend rejected the message (${response.status}): ${body.slice(0, 180)}`.replace(/Bearer\s+\S+/gi, "Bearer [redacted]"));
  }
}

async function sendWithSmtp(input: {
  subject: string;
  text: string;
  filename?: string;
  pdfBytes?: Uint8Array;
}) {
  const port = Number(process.env.SMTP_PORT?.trim() || "587");
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST!.trim(),
    port,
    secure: port === 465,
    auth: {
      user: process.env.SMTP_USER!.trim(),
      pass: process.env.SMTP_PASS!.trim(),
    },
  });
  await transporter.sendMail({
    from: smtpFromAddress(),
    to: JEFF_EMAIL,
    subject: input.subject,
    text: input.text,
    attachments:
      input.filename && input.pdfBytes
        ? [
            {
              filename: input.filename,
              content: Buffer.from(input.pdfBytes),
              contentType: "application/pdf",
            },
          ]
        : undefined,
  });
}
