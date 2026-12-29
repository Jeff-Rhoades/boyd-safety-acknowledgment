"use client";

import { FormEvent, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { SignaturePad, type SignaturePadHandle } from "./SignaturePad";
import {
  ACKNOWLEDGMENTS,
  COMPANY_NAME,
  FOOTER_TAGLINE,
  FORM_SUBTITLE,
  FORM_TITLE,
  HEADER_LINE,
  JEFF_EMAIL,
  chicagoTodayIso,
  formatMmDdYyyy,
  parseFlexibleDate,
} from "@/lib/form";

type Confirmation = {
  filename: string;
  emailed: boolean;
  emailConfigured: boolean;
  pdfBase64: string;
};

export function SignForm() {
  const params = useSearchParams();
  const padRef = useRef<SignaturePadHandle | null>(null);
  const prefillName = (params.get("name") ?? "").trim();
  const prefillStart = parseFlexibleDate(params.get("start") ?? "") ?? "";

  const [employeeName, setEmployeeName] = useState(prefillName);
  const [startDate, setStartDate] = useState(prefillStart);
  const [acks, setAcks] = useState([false, false, false]);
  const [typedName, setTypedName] = useState(prefillName);
  const [signedDate, setSignedDate] = useState(chicagoTodayIso());
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState<Confirmation | null>(null);

  const todayLabel = useMemo(() => formatMmDdYyyy(chicagoTodayIso()), []);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!employeeName.trim()) return setError("Enter your full legal name.");
    if (!parseFlexibleDate(startDate)) return setError("Enter your start date.");
    if (acks.some((checked) => !checked)) return setError("Check all three acknowledgments.");
    if (!padRef.current || padRef.current.isEmpty()) return setError("Sign on the screen with your finger or mouse.");
    if (!typedName.trim()) return setError("Type your full name to confirm.");
    if (typedName.trim().toLowerCase() !== employeeName.trim().toLowerCase()) {
      return setError("The typed confirmation name must match your full legal name.");
    }
    if (!parseFlexibleDate(signedDate)) return setError("Enter the signing date.");
    const signatureDataUrl = padRef.current.toDataUrl();
    if (!signatureDataUrl) return setError("Sign on the screen with your finger or mouse.");

    setSubmitting(true);
    try {
      const response = await fetch("/api/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeName,
          startDate,
          ackManual: acks[0],
          ackSafety: acks[1],
          ackOrientation: acks[2],
          signatureDataUrl,
          typedName,
          signedDate,
        }),
      });
      const data = (await response.json()) as Confirmation & { error?: string };
      if (!response.ok) {
        setError(data.error || "The form could not be submitted. Try again.");
        return;
      }
      setDone(data);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setError("The form could not be submitted. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return <ConfirmationScreen confirmation={done} employeeName={employeeName} />;
  }

  return (
    <form className="sheet" onSubmit={onSubmit} noValidate>
      <Image className="logo" src="/boyd-electric-logo.png" alt="Boyd Electric" width={92} height={76} priority />
      <p className="kicker">{COMPANY_NAME}</p>
      <h1>{FORM_TITLE}</h1>
      <p className="subtitle">{FORM_SUBTITLE}</p>
      <p className="header-line">{HEADER_LINE}</p>

      <label className="field">
        <span>Employee full legal name</span>
        <input
          name="employeeName"
          autoComplete="name"
          value={employeeName}
          onChange={(event) => setEmployeeName(event.target.value)}
          required
        />
      </label>

      <label className="field">
        <span>Start date</span>
        <input
          name="startDate"
          type="date"
          value={startDate}
          onChange={(event) => setStartDate(event.target.value)}
          required
        />
      </label>

      <fieldset className="acks">
        <legend>Required acknowledgments</legend>
        {ACKNOWLEDGMENTS.map((text, index) => (
          <label key={text} className="check">
            <input
              type="checkbox"
              checked={acks[index]}
              onChange={(event) => {
                const next = [...acks];
                next[index] = event.target.checked;
                setAcks(next);
              }}
            />
            <span>{text}</span>
          </label>
        ))}
      </fieldset>

      <div className="sign-block">
        <div className="sign-head">
          <span>Sign on screen</span>
          <button
            type="button"
            className="text-btn"
            onClick={() => padRef.current?.clear()}
          >
            Clear
          </button>
        </div>
        <p className="hint">Use your finger or mouse. The page will stay still while you sign.</p>
        <SignaturePad ref={padRef} disabled={submitting} />
      </div>

      <label className="field">
        <span>Typed full name confirmation</span>
        <input
          name="typedName"
          autoComplete="name"
          value={typedName}
          onChange={(event) => setTypedName(event.target.value)}
          required
        />
      </label>

      <label className="field">
        <span>Date (MM/DD/YYYY)</span>
        <input
          name="signedDate"
          type="date"
          value={signedDate}
          onChange={(event) => setSignedDate(event.target.value)}
          required
        />
        <small>Today in Central Time is {todayLabel}.</small>
      </label>

      {error ? <p className="error" role="alert">{error}</p> : null}

      <button className="primary" type="submit" disabled={submitting}>
        {submitting ? "Saving signed form… Keep this page open." : "Submit signed acknowledgment"}
      </button>
      <p className="fineprint">{FOOTER_TAGLINE}</p>
    </form>
  );
}

function ConfirmationScreen({
  confirmation,
  employeeName,
}: {
  confirmation: Confirmation;
  employeeName: string;
}) {
  const [shareNote, setShareNote] = useState<string | null>(null);

  function pdfBlob() {
    const binary = atob(confirmation.pdfBase64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return new Blob([bytes], { type: "application/pdf" });
  }

  function downloadPdf() {
    const url = URL.createObjectURL(pdfBlob());
    const link = document.createElement("a");
    link.href = url;
    link.download = confirmation.filename;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function emailJeff() {
    const file = new File([pdfBlob()], confirmation.filename, { type: "application/pdf" });
    const shareData = {
      files: [file],
      title: confirmation.filename,
      text: `Signed Handbook and Safety Acknowledgment for ${employeeName}`,
    };
    try {
      if (navigator.canShare?.(shareData)) {
        await navigator.share(shareData);
        return;
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
    }
    const subject = encodeURIComponent(`Signed Handbook and Safety Acknowledgment — ${employeeName}`);
    const body = encodeURIComponent(
      "Please find my signed Handbook and Safety Acknowledgment. If the PDF is not attached, download it from the confirmation page and attach the file.",
    );
    window.location.href = `mailto:${JEFF_EMAIL}?subject=${subject}&body=${body}`;
    setShareNote("If your mail app opens without the PDF attached, download the signed PDF and attach it before sending.");
  }

  return (
    <section className="sheet confirm">
      <Image className="logo" src="/boyd-electric-logo.png" alt="Boyd Electric" width={92} height={76} priority />
      <p className="kicker">{COMPANY_NAME}</p>
      <h1>Acknowledgment signed</h1>
      <p className="subtitle">Thank you, {employeeName}. Your signed form has been saved.</p>
      {confirmation.emailed ? (
        <p className="status ok">The signed PDF was automatically emailed to Jeff Rhoades at {JEFF_EMAIL}.</p>
      ) : (
        <p className="status warn">
          {confirmation.emailConfigured
            ? `The signed PDF was saved, but automatic email to ${JEFF_EMAIL} did not go through. Use the button below to send it.`
            : `Automatic email is not configured yet. Send the signed PDF to Jeff Rhoades at ${JEFF_EMAIL}.`}
        </p>
      )}
      <div className="actions">
        {!confirmation.emailed ? (
          <button className="primary" type="button" onClick={emailJeff}>
            Email Signed PDF to Jeff
          </button>
        ) : null}
        <button className="secondary" type="button" onClick={downloadPdf}>
          Download Signed PDF
        </button>
      </div>
      {shareNote ? <p className="hint">{shareNote}</p> : null}
    </section>
  );
}
