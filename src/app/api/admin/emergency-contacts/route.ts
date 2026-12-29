import { NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-auth";
import { sql } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Row = {
  id: string;
  employee_name: string;
  signed_at: string | Date;
  email_sent: boolean;
};

export async function GET() {
  if (!(await isAdminRequest())) {
    return NextResponse.json({ error: "Admin sign-in required." }, { status: 401 });
  }
  const rows = await sql<Row>(
    `select id, employee_name, signed_at, email_sent
     from emergency_contacts
     order by signed_at desc
     limit 500`,
  );
  return NextResponse.json({
    submissions: rows.map((row) => ({
      id: row.id,
      employeeName: row.employee_name,
      signedAt: new Date(row.signed_at).toISOString(),
      emailSent: row.email_sent,
    })),
  });
}
