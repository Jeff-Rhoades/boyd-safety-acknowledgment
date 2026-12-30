"use client";

import { useState } from "react";
import Image from "next/image";
import { COMPANY_NAME, HEADER_LINE } from "@/lib/form";
import { DONE_SUCCESS_MESSAGE, type DoneParseResult } from "@/lib/done";

export function DoneConfirm({ parsed }: { parsed: DoneParseResult }) {
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState(false);

  async function onConfirm() {
    if (!parsed.ok || submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const response = await fetch("/api/done", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          n: parsed.value.name,
          s: parsed.value.subject,
          t: parsed.value.token,
          k: parsed.value.kind,
          r: parsed.value.reference,
        }),
      });
      const data = (await response.json().catch(() => null)) as { error?: string; message?: string } | null;
      if (!response.ok) {
        setError(data?.error || "Jeff was not notified. Try again.");
        return;
      }
      setConfirmed(true);
    } catch {
      setError("Jeff was not notified. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="sheet">
      <Image className="logo" src="/boyd-electric-logo.png" alt="Boyd Electric" width={92} height={76} priority />
      <p className="kicker">{COMPANY_NAME}</p>
      <h1>Confirm this is done</h1>
      <p className="header-line">{HEADER_LINE}</p>

      {!parsed.ok ? (
        <p className="error">{parsed.error}</p>
      ) : confirmed ? (
        <p className="status ok">{DONE_SUCCESS_MESSAGE}</p>
      ) : (
        <>
          <p className="confirm-label">Employee</p>
          <p className="confirm-value">{parsed.value.name}</p>
          <p className="confirm-label">Task</p>
          <p className="confirm-value">{parsed.value.subject}</p>
          {parsed.value.kind ? (
            <>
              <p className="confirm-label">Kind</p>
              <p className="confirm-value">{parsed.value.kind}</p>
            </>
          ) : null}
          {parsed.value.reference ? (
            <>
              <p className="confirm-label">Reference</p>
              <p className="confirm-value">{parsed.value.reference}</p>
            </>
          ) : null}
          <p className="hint">Press Confirm only after this task is finished. Opening this page does not notify Jeff.</p>
          {error ? <p className="error">{error}</p> : null}
          <button className="primary confirm-btn" type="button" onClick={onConfirm} disabled={submitting}>
            {submitting ? "Sending…" : "Confirm"}
          </button>
        </>
      )}
    </section>
  );
}
