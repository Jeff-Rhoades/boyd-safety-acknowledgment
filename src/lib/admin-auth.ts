import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { sql } from "./db";

const COOKIE = "handbook_admin";
const MAX_AGE_SEC = 60 * 60 * 12;

export async function getAdminKey(): Promise<string | null> {
  const fromEnv = process.env.HANDBOOK_ADMIN_KEY?.trim() ?? "";
  if (fromEnv) return fromEnv;
  const published = (process.env.CURSOR_APP_ID?.trim() ?? "") !== "";
  if (published) return null;
  return getOrCreateLocalSecret("local_admin_key");
}

export async function adminConfigured(): Promise<boolean> {
  return Boolean(await getAdminKey());
}

export async function verifyAdminKey(candidate: string): Promise<boolean> {
  const expected = await getAdminKey();
  if (!expected) return false;
  const a = Buffer.from(candidate);
  const b = Buffer.from(expected);
  if (a.length !== b.length) {
    timingSafeEqual(b, b);
    return false;
  }
  return timingSafeEqual(a, b);
}

export async function createAdminSession(): Promise<string> {
  const secret = await getOrCreateRuntimeSecret("admin_session_secret");
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE_SEC;
  const nonce = randomBytes(16).toString("hex");
  const payload = `${exp}.${nonce}`;
  const sig = createHmac("sha256", secret).update(payload).digest("hex");
  return `${payload}.${sig}`;
}

export async function isAdminRequest(): Promise<boolean> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [exp, nonce, sig] = parts;
  if (!/^\d+$/.test(exp) || !/^[0-9a-f]+$/.test(nonce) || !/^[0-9a-f]+$/.test(sig)) return false;
  if (Number(exp) < Math.floor(Date.now() / 1000)) return false;
  const secret = await getOrCreateRuntimeSecret("admin_session_secret");
  const expected = createHmac("sha256", secret).update(`${exp}.${nonce}`).digest("hex");
  const a = Buffer.from(sig, "hex");
  const b = Buffer.from(expected, "hex");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function adminCookieHeader(token: string, secure: boolean): string {
  const parts = [
    `${COOKIE}=${token}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${MAX_AGE_SEC}`,
  ];
  if (secure) parts.push("Secure");
  return parts.join("; ");
}

export function clearAdminCookieHeader(secure: boolean): string {
  const parts = [`${COOKIE}=`, "Path=/", "HttpOnly", "SameSite=Lax", "Max-Age=0"];
  if (secure) parts.push("Secure");
  return parts.join("; ");
}

async function getOrCreateLocalSecret(name: string): Promise<string> {
  return getOrCreateRuntimeSecret(name);
}

async function getOrCreateRuntimeSecret(name: string): Promise<string> {
  const existing = await sql<{ value: string }>(
    "select value from app_runtime_secrets where name = $1",
    [name],
  );
  if (existing[0]?.value) return existing[0].value;
  const value = randomBytes(32).toString("hex");
  await sql(
    "insert into app_runtime_secrets (name, value) values ($1, $2) on conflict (name) do nothing",
    [name, value],
  );
  const stored = await sql<{ value: string }>(
    "select value from app_runtime_secrets where name = $1",
    [name],
  );
  return stored[0]?.value ?? value;
}
