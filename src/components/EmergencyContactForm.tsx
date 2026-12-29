"use client";

import { FormEvent, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { SignaturePad, type SignaturePadHandle } from "./SignaturePad";
import { COMPANY_NAME, FOOTER_TDLR, JEFF_EMAIL, chicagoTodayIso, formatMmDdYyyy } from "@/lib/form";
import { EMERGENCY_HEADER_LINE, EMERGENCY_INTRO, EMERGENCY_TITLE, cleanPhone } from "@/lib/emergency";

type Confirmation = {
  filename: string;
  emailed: boolean;
  emailConfigured: boolean;
  pdfBase64: string;
};

export function EmergencyContactForm() {
  const params = useSearchParams();
  const padRef = useRef<SignaturePadHandle | null>(null);
  const prefillName = (params.get("name") ?? "").trim();

  const [employeeName, setEmployeeName] = useState(prefillName);
  const [primaryName, setPrimaryName] = useState("");
  const [primaryPhone, setPrimaryPhone] = useState("");
  const [primaryRelation, setPrimaryRelation] = useState("");
  const [secondaryName, setSecondaryName] = useState("");
  const [secondaryPhone, setSecondaryPhone] = useState("");
  const [secondaryRelation, setSecondaryRelation] = useState("");
  const [signedDate, setSignedDate] = useState(chicagoTodayIso());
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState<Confirmation | null>(null);

  const todayLabel = useMemo(() => formatMmDdYyyy(chicagoTodayIso()), []);

  function updateField(setter: (value: string) => void, value: string) {
    setter(value);
    if (error) setError(null);
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!employeeName.trim()) return setError("Enter your full name.");
    if (!primaryName.trim()) return setError("Enter the primary contact name.");
    if (!cleanPhone(primaryPhone)) return setError("Enter a valid primary contact phone.");
    if (!primaryRelation.trim()) return setError("Enter the primary contact relation.");
    const secondaryStarted = Boolean(secondaryName.trim() || secondaryPhone.trim() || secondaryRelation.trim());
    if (secondaryStarted) {
      if (!secondaryName.trim()) return setError("Enter the secondary contact name, or leave all secondary fields blank.");
      if (!cleanPhone(secondaryPhone)) {
        return setError("Enter a valid secondary contact phone, or leave all secondary fields blank.");
      }
      if (!secondaryRelation.trim()) {
        return setError("Enter the secondary contact relation, or leave all secondary fields blank.");
      }
    }
    if (!padRef.current || padRef.current.isEmpty()) return setError("Sign on the screen with your finger or mouse.");
    if (!signedDate) return setError("Enter the signing date.");
    const signatureDataUrl = padRef.current.toDataUrl();
    if (!signatureDataUrl) return setError("Sign on the screen with your finger or mouse.");

    setSubmitting(true);
    try {
      const response = await fetch("/api/emergency-contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeName,
          primaryName,
          primaryPhone,
          primaryRelation,
          secondaryName,
          secondaryPhone,
          secondaryRelation,
          signatureDataUrl,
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
      <h1>{EMERGENCY_TITLE}</h1>
      <p className="subtitle">{EMERGENCY_INTRO}</p>
      <p className="header-line">{EMERGENCY_HEADER_LINE}</p>

      <label className="field">
        <span>Employee Full Name</span>
        <input
          name="employeeName"
          autoComplete="name"
          value={employeeName}
          onChange={(event) => updateField(setEmployeeName, event.target.value)}
          required
        />
      </label>

      <fieldset className="contact-block">
        <legend>Primary Contact</legend>
        <label className="field">
          <span>Name</span>
          <input
            name="primaryName"
            autoComplete="off"
            value={primaryName}
            onChange={(event) => updateField(setPrimaryName, event.target.value)}
            required
          />
        </label>
        <label className="field">
          <span>Contact Phone</span>
          <input
            name="primaryPhone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={primaryPhone}
            onChange={(event) => updateField(setPrimaryPhone, event.target.value)}
            required
          />
        </label>
        <label className="field">
          <span>Relation</span>
          <input
            name="primaryRelation"
            autoComplete="off"
            value={primaryRelation}
            onChange={(event) => updateField(setPrimaryRelation, event.target.value)}
            required
          />
        </label>
      </fieldset>

      <fieldset className="contact-block">
        <legend>Secondary Contact</legend>
        <p className="hint">Encouraged, but optional. If you fill in any secondary field, complete all three.</p>
        <label className="field">
          <span>Name</span>
          <input
            name="secondaryName"
            autoComplete="off"
            value={secondaryName}
            onChange={(event) => updateField(setSecondaryName, event.target.value)}
          />
        </label>
        <label className="field">
          <span>Contact Phone</span>
          <input
            name="secondaryPhone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={secondaryPhone}
            onChange={(event) => updateField(setSecondaryPhone, event.target.value)}
          />
        </label>
        <label className="field">
          <span>Relation</span>
          <input
            name="secondaryRelation"
            autoComplete="off"
            value={secondaryRelation}
            onChange={(event) => updateField(setSecondaryRelation, event.target.value)}
          />
        </label>
      </fieldset>

      <div className="sign-block" onPointerDown={() => error && setError(null)}>
        <div className="sign-head">
          <span>Employee Signature</span>
          <button type="button" className="text-btn" onClick={() => padRef.current?.clear()}>
            Clear
          </button>
        </div>
        <p className="hint">Use your finger or mouse. The page will stay still while you sign.</p>
        <SignaturePad ref={padRef} disabled={submitting} />
      </div>

      <label className="field">
        <span>Date</span>
        <input
          name="signedDate"
          type="date"
          value={signedDate}
          onChange={(event) => updateField(setSignedDate, event.target.value)}
          required
        />
        <small>Today in Central Time is {todayLabel}.</small>
      </label>

      {error ? <p className="error" role="alert">{error}</p> : null}

      <button className="primary" type="submit" disabled={submitting}>
        {submitting ? "Saving signed form… Keep this page open." : "Submit emergency contact info"}
      </button>
      <p className="fineprint">{FOOTER_TDLR}</p>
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
      text: `Signed Emergency Contact Info for ${employeeName}`,
    };
    try {
      if (navigator.canShare?.(shareData)) {
        await navigator.share(shareData);
        return;
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
    }
    const subject = encodeURIComponent(`Emergency Contact Info — ${employeeName}`);
    const body = encodeURIComponent(
      "Please find my signed Emergency Contact Info form. If the PDF is not attached, download it from the confirmation page and attach the file.",
    );
    window.location.href = `mailto:${JEFF_EMAIL}?subject=${subject}&body=${body}`;
    setShareNote("If your mail app opens without the PDF attached, download the signed PDF and attach it before sending.");
  }

  return (
    <section className="sheet confirm">
      <Image className="logo" src="/boyd-electric-logo.png" alt="Boyd Electric" width={92} height={76} priority />
      <p className="kicker">{COMPANY_NAME}</p>
      <h1>Emergency contact info saved</h1>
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
