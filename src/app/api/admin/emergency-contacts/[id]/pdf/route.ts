import { NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-auth";
import { sql } from "@/lib/db";
import { sanitizeFilenamePart } from "@/lib/form";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!(await isAdminRequest())) {
    return NextResponse.json({ error: "Admin sign-in required." }, { status: 401 });
  }
  const { id } = await context.params;
  if (!UUID.test(id)) {
    return NextResponse.json({ error: "Emergency contact form not found." }, { status: 404 });
  }
  const rows = await sql<{ employee_name: string; pdf_bytes: Buffer | Uint8Array }>(
    "select employee_name, pdf_bytes from emergency_contacts where id = $1",
    [id],
  );
  const row = rows[0];
  if (!row) {
    return NextResponse.json({ error: "Emergency contact form not found." }, { status: 404 });
  }
  const filename = `Boyd-Electric-Emergency-Contact-Info-${sanitizeFilenamePart(row.employee_name)}.pdf`;
  const pdf = Buffer.from(row.pdf_bytes);
  return new NextResponse(pdf, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
