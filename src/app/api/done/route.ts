import { NextResponse } from "next/server";
import { confirmDone } from "@/lib/done-confirm";
import { claimDoneToken, markDoneFailed, markDoneSent } from "@/lib/done-store";
import { parseDoneParams } from "@/lib/done";
import { sendPlainTextToJeff } from "@/lib/email";
import { takeRateLimit } from "@/lib/rate-limit";
import { clientIp, isSameOriginBrowserRequest } from "@/lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" };

export async function GET() {
  return NextResponse.json({ error: "Open the confirmation page and press Confirm." }, { status: 405, headers: NO_STORE });
}

export async function HEAD() {
  return new NextResponse(null, { status: 405, headers: { ...NO_STORE, Allow: "POST" } });
}

export async function POST(request: Request) {
  if (!isSameOriginBrowserRequest(request)) {
    return NextResponse.json({ error: "Confirm this from the confirmation page." }, { status: 403, headers: NO_STORE });
  }

  const ip = clientIp(request);
  if (!takeRateLimit(`done:${ip}`, 12, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many confirmations from this device. Try again later." }, { status: 429, headers: NO_STORE });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Confirm this task as JSON." }, { status: 400, headers: NO_STORE });
  }

  const parsed = parseDoneParams(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400, headers: NO_STORE });
  }

  if (!takeRateLimit(`done-token:${parsed.value.token}`, 6, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many confirmations for this link. Try again later." }, { status: 429, headers: NO_STORE });
  }

  const result = await confirmDone(parsed.value, {
    claim: claimDoneToken,
    markSent: markDoneSent,
    markFailed: markDoneFailed,
    send: sendPlainTextToJeff,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status, headers: NO_STORE });
  }
  return NextResponse.json({ ok: true, message: result.message, alreadySent: result.alreadySent }, { headers: NO_STORE });
}
