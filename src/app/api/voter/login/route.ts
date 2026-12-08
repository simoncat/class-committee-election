import { NextResponse } from "next/server";
import { createVoterSession, VOTER_COOKIE } from "@/lib/auth";
import { findClassmateByVoteCode } from "@/lib/election";
import { normalizeVoteCode } from "@/lib/vote-codes";
import {
  clearRateLimit,
  consumeRateLimit,
  voteCodeAttemptBucket,
  VOTER_LOGIN_GLOBAL_BUCKET,
} from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const normalized = normalizeVoteCode(String(body.code ?? ""));
    const codeBucket = voteCodeAttemptBucket(normalized);

    const globalLimit = await consumeRateLimit(VOTER_LOGIN_GLOBAL_BUCKET, {
      maxAttempts: 60,
      windowMs: 15 * 60 * 1000,
      lockMs: 15 * 60 * 1000,
    });
    if (!globalLimit.ok) {
      return NextResponse.json(
        { error: globalLimit.message },
        {
          status: 429,
          headers: { "Retry-After": String(globalLimit.retryAfterSec) },
        },
      );
    }

    const codeLimit = await consumeRateLimit(codeBucket, {
      maxAttempts: 5,
      windowMs: 15 * 60 * 1000,
      lockMs: 15 * 60 * 1000,
    });
    if (!codeLimit.ok) {
      return NextResponse.json(
        { error: codeLimit.message },
        {
          status: 429,
          headers: { "Retry-After": String(codeLimit.retryAfterSec) },
        },
      );
    }

    const classmate = await findClassmateByVoteCode(normalized);
    if (!classmate) {
      return NextResponse.json({ error: "投票碼無效" }, { status: 401 });
    }

    await clearRateLimit(codeBucket);
    const token = await createVoterSession(classmate.id);
    const res = NextResponse.json({
      ok: true,
      voter: {
        id: classmate.id,
        name: classmate.name,
        code: classmate.code,
      },
    });
    res.cookies.set(VOTER_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 8,
      secure: process.env.NODE_ENV === "production",
    });
    return res;
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "登入失敗" },
      { status: 500 },
    );
  }
}
