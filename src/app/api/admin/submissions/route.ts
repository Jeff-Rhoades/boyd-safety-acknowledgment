import { NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-auth";
import { sql } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Row = {
  id: string;
  employee_name: string;
  start_date: string | Date;
  signed_at: string | Date;
  email_sent: boolean;
  email_error: string | null;
};

export async function GET() {
  if (!(await isAdminRequest())) {
    return NextResponse.json({ error: "Admin sign-in required." }, { status: 401 });
  }
  const rows = await sql<Row>(
    `select id, employee_name, start_date, signed_at, email_sent, email_error
     from acknowledgments
     order by signed_at desc
     limit 500`,
  );
  return NextResponse.json({
    submissions: rows.map((row) => ({
      id: row.id,
      employeeName: row.employee_name,
      startDate: toIsoDate(row.start_date),
      signedAt: new Date(row.signed_at).toISOString(),
      emailSent: row.email_sent,
      emailError: row.email_error,
    })),
  });
}

function toIsoDate(value: string | Date): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}
