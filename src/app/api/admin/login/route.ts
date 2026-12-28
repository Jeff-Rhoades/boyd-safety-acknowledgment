import { NextResponse } from "next/server";
import { adminCookieHeader, createAdminSession, verifyAdminKey, adminConfigured } from "@/lib/admin-auth";
import { takeRateLimit } from "@/lib/rate-limit";
import { clientIp, isSameOriginBrowserRequest } from "@/lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isSameOriginBrowserRequest(request)) {
    return NextResponse.json({ error: "Open the admin page to sign in." }, { status: 403 });
  }
  const ip = clientIp(request);
  if (!takeRateLimit(`admin-login:${ip}`, 10, 15 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many sign-in attempts. Try again later." }, { status: 429 });
  }
  if (!(await adminConfigured())) {
    return NextResponse.json(
      { error: "Admin access is not configured yet. Add the generated admin key in App Secrets." },
      { status: 503 },
    );
  }
  let body: { key?: unknown };
  try {
    body = (await request.json()) as { key?: unknown };
  } catch {
    return NextResponse.json({ error: "Enter the admin key." }, { status: 400 });
  }
  const key = typeof body.key === "string" ? body.key : "";
  if (!(await verifyAdminKey(key))) {
    return NextResponse.json({ error: "That admin key is not correct." }, { status: 401 });
  }
  const token = await createAdminSession();
  const secure = new URL(request.url).protocol === "https:";
  const response = NextResponse.json({ ok: true });
  response.headers.set("Set-Cookie", adminCookieHeader(token, secure));
  return response;
}
