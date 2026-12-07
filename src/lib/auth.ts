import { cookies } from "next/headers";
import { sql } from "./db";
import { randomBytes, timingSafeEqual } from "node:crypto";

const COOKIE = "election_admin";
const DEFAULT_PIN = "banhui2026";

export function getAdminPin(): string {
  return process.env.ADMIN_PIN?.trim() || DEFAULT_PIN;
}

export function pinMatches(input: string): boolean {
  const expected = getAdminPin();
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
  const token = jar.get(COOKIE)?.value;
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

export class AuthError extends Error {
  status = 401;
  constructor(message: string) {
    super(message);
  }
}

export { COOKIE as ADMIN_COOKIE };
