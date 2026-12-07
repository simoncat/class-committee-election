import { cookies } from "next/headers";
import { sql } from "./db";
import { randomBytes, timingSafeEqual } from "node:crypto";

const ADMIN_COOKIE = "election_admin";
const VOTER_COOKIE = "election_voter";

/** Local/dev fallback only — never shown in UI, docs, or production. */
const DEV_ONLY_ADMIN_PIN = "local-dev-admin";

export class AuthError extends Error {
  status = 401;
  constructor(message: string) {
    super(message);
  }
}

/**
 * Production and any published host must set ADMIN_PIN.
 * Without it, admin auth fails closed. Non-production may use a
 * private local default that is never displayed to users.
 */
export function resolveAdminPin(): string | null {
  const fromEnv = process.env.ADMIN_PIN?.trim();
  if (fromEnv) return fromEnv;
  if (process.env.NODE_ENV !== "production") return DEV_ONLY_ADMIN_PIN;
  return null;
}

export function adminPinConfigured(): boolean {
  return resolveAdminPin() != null;
}

export function pinMatches(input: string): boolean {
  const expected = resolveAdminPin();
  if (!expected) return false;
  const a = Buffer.from(input);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function createAdminSession(): Promise<string> {
  const token = randomBytes(24).toString("hex");
  const expires = new Date(Date.now() + 1000 * 60 * 60 * 12).toISOString();
  await sql(
    "insert into admin_sessions (token, expires_at) values ($1, $2)",
    [token, expires],
  );
  return token;
}

export async function destroyAdminSession(token: string): Promise<void> {
  await sql("delete from admin_sessions where token = $1", [token]);
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const jar = await cookies();
  const token = jar.get(ADMIN_COOKIE)?.value;
  if (!token) return false;
  const rows = await sql<{ token: string }>(
    "select token from admin_sessions where token = $1 and expires_at > now()",
    [token],
  );
  return rows.length > 0;
}

export async function requireAdmin(): Promise<void> {
  if (!(await isAdminAuthenticated())) {
    throw new AuthError("需要管理員權限");
  }
}

export async function createVoterSession(classmateId: number): Promise<string> {
  const token = randomBytes(24).toString("hex");
  const expires = new Date(Date.now() + 1000 * 60 * 60 * 8).toISOString();
  await sql(
    "insert into voter_sessions (token, classmate_id, expires_at) values ($1, $2, $3)",
    [token, classmateId, expires],
  );
  return token;
}

export async function destroyVoterSession(token: string): Promise<void> {
  await sql("delete from voter_sessions where token = $1", [token]);
}

export async function getVoterClassmateId(): Promise<number | null> {
  const jar = await cookies();
  const token = jar.get(VOTER_COOKIE)?.value;
  if (!token) return null;
  const rows = await sql<{ classmate_id: number }>(
    "select classmate_id from voter_sessions where token = $1 and expires_at > now()",
    [token],
  );
  return rows[0]?.classmate_id ?? null;
}

export async function requireVoter(): Promise<number> {
  const id = await getVoterClassmateId();
  if (!id) throw new AuthError("請先輸入個人投票碼登入");
  return id;
}

export { ADMIN_COOKIE, VOTER_COOKIE };
