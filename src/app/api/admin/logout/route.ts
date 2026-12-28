import { NextResponse } from "next/server";
import { clearAdminCookieHeader } from "@/lib/admin-auth";
import { isSameOriginBrowserRequest } from "@/lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isSameOriginBrowserRequest(request)) {
    return NextResponse.json({ error: "Open the admin page to sign out." }, { status: 403 });
  }
  const secure = new URL(request.url).protocol === "https:";
  const response = NextResponse.json({ ok: true });
  response.headers.set("Set-Cookie", clearAdminCookieHeader(secure));
  return response;
}
