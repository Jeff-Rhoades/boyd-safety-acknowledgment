import { sql } from "./db";
import type { DoneFields } from "./done";
import type { DoneClaim } from "./done-confirm";

export async function claimDoneToken(fields: DoneFields): Promise<DoneClaim> {
  const inserted = await sql<{ token: string }>(
    `insert into done_confirmations (
      token, employee_name, task, kind, reference, status, confirmed_at
    ) values ($1,$2,$3,$4,$5,'sending', now())
    on conflict (token) do nothing
    returning token`,
    [fields.token, fields.name, fields.subject, fields.kind, fields.reference],
  );
  if (inserted.length > 0) return "claimed";

  const reclaimed = await sql<{ token: string }>(
    `update done_confirmations
     set employee_name = $2,
         task = $3,
         kind = $4,
         reference = $5,
         status = 'sending',
         email_error = null,
         confirmed_at = now()
     where token = $1
       and (
         status = 'failed'
         or (status = 'sending' and confirmed_at < now() - interval '2 minutes')
       )
     returning token`,
    [fields.token, fields.name, fields.subject, fields.kind, fields.reference],
  );
  if (reclaimed.length > 0) return "claimed";

  const rows = await sql<{ status: string }>(`select status from done_confirmations where token = $1`, [fields.token]);
  if (rows[0]?.status === "sent") return "already_sent";
  return "in_progress";
}

export async function markDoneSent(token: string): Promise<void> {
  await sql(`update done_confirmations set status = 'sent', email_error = null where token = $1`, [token]);
}

export async function markDoneFailed(token: string, error: string): Promise<void> {
  await sql(`update done_confirmations set status = 'failed', email_error = $2 where token = $1`, [
    token,
    error.slice(0, 300),
  ]);
}
