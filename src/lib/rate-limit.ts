import { createHash } from "node:crypto";
import { sql } from "./db";

export type RateLimitResult =
  | { ok: true }
  | { ok: false; retryAfterSec: number; message: string };

/**
 * Fixed-window counter with lockout after maxAttempts.
 * Buckets must be server-chosen (global or per-target), never client IP headers.
 */
export async function consumeRateLimit(
  bucket: string,
  opts: {
    maxAttempts: number;
    windowMs: number;
    lockMs: number;
  },
): Promise<RateLimitResult> {
  const now = Date.now();
  const rows = await sql<{
    attempts: number;
    window_started_at: string;
    locked_until: string | null;
  }>("select attempts, window_started_at, locked_until from rate_limits where bucket = $1", [
    bucket,
  ]);

  if (rows.length === 0) {
    await sql(
      "insert into rate_limits (bucket, attempts, window_started_at, locked_until) values ($1, 1, now(), null)",
      [bucket],
    );
    return { ok: true };
  }

  const row = rows[0];
  const lockedUntil = row.locked_until ? new Date(row.locked_until).getTime() : 0;
  if (lockedUntil > now) {
    const retryAfterSec = Math.max(1, Math.ceil((lockedUntil - now) / 1000));
    return {
      ok: false,
      retryAfterSec,
      message: `嘗試過於頻繁，請 ${retryAfterSec} 秒後再試`,
    };
  }

  const windowStart = new Date(row.window_started_at).getTime();
  let attempts = Number(row.attempts) || 0;

  if (now - windowStart > opts.windowMs || (row.locked_until && lockedUntil <= now)) {
    attempts = 0;
    await sql(
      "update rate_limits set attempts = 0, window_started_at = now(), locked_until = null where bucket = $1",
      [bucket],
    );
  }

  attempts += 1;

  if (attempts > opts.maxAttempts) {
    const lockedIso = new Date(now + opts.lockMs).toISOString();
    await sql(
      "update rate_limits set attempts = $2, locked_until = $3::timestamptz where bucket = $1",
      [bucket, attempts, lockedIso],
    );
    const retryAfterSec = Math.max(1, Math.ceil(opts.lockMs / 1000));
    return {
      ok: false,
      retryAfterSec,
      message: `嘗試次數過多，請 ${retryAfterSec} 秒後再試`,
    };
  }

  await sql("update rate_limits set attempts = $2 where bucket = $1", [
    bucket,
    attempts,
  ]);
  return { ok: true };
}

export async function clearRateLimit(bucket: string): Promise<void> {
  await sql("delete from rate_limits where bucket = $1", [bucket]);
}

/** Stable bucket id for an attempted vote code (does not trust client IP). */
export function voteCodeAttemptBucket(normalizedCode: string): string {
  const key = normalizedCode || "empty";
  const digest = createHash("sha256").update(key).digest("hex").slice(0, 24);
  return `voter-code:${digest}`;
}

export const ADMIN_LOGIN_BUCKET = "admin-login:global";
export const VOTER_LOGIN_GLOBAL_BUCKET = "voter-login:global";
