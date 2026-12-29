"use client";

import { FormEvent, useEffect, useState } from "react";
import Image from "next/image";
import { COMPANY_NAME, FORM_TITLE, formatChicagoTimestamp, formatMmDdYyyy } from "@/lib/form";

type Submission = {
  id: string;
  employeeName: string;
  startDate: string;
  signedAt: string;
  emailSent: boolean;
  emailError: string | null;
};

type EmergencySubmission = {
  id: string;
  employeeName: string;
  signedAt: string;
  emailSent: boolean;
};

export function AdminApp() {
  const [key, setKey] = useState("");
  const [authed, setAuthed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<Submission[]>([]);
  const [emergencyRows, setEmergencyRows] = useState<EmergencySubmission[]>([]);

  async function load() {
    const response = await fetch("/api/admin/submissions");
    if (response.status === 401) {
      setAuthed(false);
      setRows([]);
      setEmergencyRows([]);
      return;
    }
    const data = (await response.json()) as { submissions?: Submission[]; error?: string };
    if (!response.ok) {
      setError(data.error || "Could not load acknowledgments.");
      return;
    }
    const emergencyResponse = await fetch("/api/admin/emergency-contacts");
    const emergencyData = (await emergencyResponse.json()) as {
      submissions?: EmergencySubmission[];
      error?: string;
    };
    if (!emergencyResponse.ok) {
      setError(emergencyData.error || "Could not load emergency contact forms.");
      return;
    }
    setAuthed(true);
    setRows(data.submissions ?? []);
    setEmergencyRows(emergencyData.submissions ?? []);
  }

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, []);

  async function onLogin(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const response = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key }),
    });
    const data = (await response.json()) as { error?: string };
    if (!response.ok) {
      setError(data.error || "Could not sign in.");
      return;
    }
    setKey("");
    setLoading(true);
    await load();
    setLoading(false);
  }

  async function onLogout() {
    await fetch("/api/admin/logout", { method: "POST" });
    setAuthed(false);
    setRows([]);
    setEmergencyRows([]);
  }

  if (loading) {
    return (
      <section className="sheet">
        <p>Loading…</p>
      </section>
    );
  }

  if (!authed) {
    return (
      <form className="sheet" onSubmit={onLogin}>
        <Image className="logo" src="/boyd-electric-logo.png" alt="Boyd Electric" width={92} height={76} priority />
        <p className="kicker">{COMPANY_NAME}</p>
        <h1>Admin</h1>
        <p className="subtitle">{FORM_TITLE}</p>
        <label className="field">
          <span>Admin key</span>
          <input
            type="password"
            autoComplete="current-password"
            value={key}
            onChange={(event) => setKey(event.target.value)}
            required
          />
        </label>
        {error ? <p className="error" role="alert">{error}</p> : null}
        <button className="primary" type="submit">Open acknowledgments</button>
      </form>
    );
  }

  return (
    <section className="sheet admin">
      <div className="admin-head">
        <div>
          <Image className="logo" src="/boyd-electric-logo.png" alt="Boyd Electric" width={92} height={76} priority />
          <p className="kicker">{COMPANY_NAME}</p>
          <h1>Completed acknowledgments</h1>
        </div>
        <button className="text-btn" type="button" onClick={onLogout}>Sign out</button>
      </div>
      {rows.length === 0 ? (
        <p className="hint">No signed acknowledgments yet.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Employee</th>
                <th>Start date</th>
                <th>Signed</th>
                <th>Email</th>
                <th>PDF</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>{row.employeeName}</td>
                  <td>{formatMmDdYyyy(row.startDate)}</td>
                  <td>{formatChicagoTimestamp(new Date(row.signedAt))}</td>
                  <td>{row.emailSent ? "Sent to Jeff" : "Not sent"}</td>
                  <td>
                    <a href={`/api/admin/submissions/${row.id}/pdf`}>Download</a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <h2 className="admin-subhead">Completed emergency contact forms</h2>
      {emergencyRows.length === 0 ? (
        <p className="hint">No signed emergency contact forms yet.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Employee</th>
                <th>Signed</th>
                <th>Email</th>
                <th>PDF</th>
              </tr>
            </thead>
            <tbody>
              {emergencyRows.map((row) => (
                <tr key={row.id}>
                  <td>{row.employeeName}</td>
                  <td>{formatChicagoTimestamp(new Date(row.signedAt))}</td>
                  <td>{row.emailSent ? "Sent to Jeff" : "Not sent"}</td>
                  <td>
                    <a href={`/api/admin/emergency-contacts/${row.id}/pdf`}>Download</a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
