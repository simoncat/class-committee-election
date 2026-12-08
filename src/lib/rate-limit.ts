import { createHash } from "node:crypto";
import { sql } from "./db";

export type RateLimitResult =
  | { ok: true }
  | { ok: false; retryAfterSec: number; message: string };

/**
 * Atomic fixed-window counter with lockout.
 * Single INSERT ... ON CONFLICT DO UPDATE ... RETURNING (no read-then-write race).
 */
export async function consumeRateLimit(
  bucket: string,
  opts: {
    maxAttempts: number;
    windowMs: number;
    lockMs: number;
  },
): Promise<RateLimitResult> {
  const rows = await sql<{
    attempts: number;
    locked_until: string | null;
  }>(
    `insert into rate_limits (bucket, attempts, window_started_at, locked_until)
     values ($1, 1, now(), null)
     on conflict (bucket) do update set
       attempts = case
         when rate_limits.locked_until is not null and rate_limits.locked_until > now()
           then rate_limits.attempts
         when rate_limits.window_started_at <= now() - ($2::double precision * interval '1 millisecond')
           or (rate_limits.locked_until is not null and rate_limits.locked_until <= now())
           then 1
         else rate_limits.attempts + 1
       end,
       window_started_at = case
         when rate_limits.locked_until is not null and rate_limits.locked_until > now()
           then rate_limits.window_started_at
         when rate_limits.window_started_at <= now() - ($2::double precision * interval '1 millisecond')
           or (rate_limits.locked_until is not null and rate_limits.locked_until <= now())
           then now()
         else rate_limits.window_started_at
       end,
       locked_until = case
         when rate_limits.locked_until is not null and rate_limits.locked_until > now()
           then rate_limits.locked_until
         when (
           case
             when rate_limits.window_started_at <= now() - ($2::double precision * interval '1 millisecond')
               or (rate_limits.locked_until is not null and rate_limits.locked_until <= now())
               then 1
             else rate_limits.attempts + 1
           end
         ) > $3
           then now() + ($4::double precision * interval '1 millisecond')
         else null
       end
     returning attempts, locked_until`,
    [bucket, opts.windowMs, opts.maxAttempts, opts.lockMs],
  );

  const row = rows[0];
  if (!row) {
    return { ok: false, retryAfterSec: 60, message: "暫時無法驗證，請稍後再試" };
  }

  const now = Date.now();
  const lockedUntil = row.locked_until ? new Date(row.locked_until).getTime() : 0;
  if (lockedUntil > now || row.attempts > opts.maxAttempts) {
    const retryAfterSec = Math.max(
      1,
      lockedUntil > now
        ? Math.ceil((lockedUntil - now) / 1000)
        : Math.ceil(opts.lockMs / 1000),
    );
    return {
      ok: false,
      retryAfterSec,
      message: `嘗試次數過多，請 ${retryAfterSec} 秒後再試`,
    };
  }

  return { ok: true };
}

export async function clearRateLimit(bucket: string): Promise<void> {
  await sql("delete from rate_limits where bucket = $1", [bucket]);
}

/** Per attempted vote-code target (client cannot pick another visitor's bucket). */
export function voteCodeAttemptBucket(normalizedCode: string): string {
  const key = normalizedCode || "empty";
  const digest = createHash("sha256").update(key).digest("hex").slice(0, 24);
  return `voter-code:${digest}`;
}

/** Single admin-PIN target (not a shared voter global lock). */
export const ADMIN_LOGIN_BUCKET = "admin-login:target";
