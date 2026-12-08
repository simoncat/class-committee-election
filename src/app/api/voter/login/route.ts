import { NextResponse } from "next/server";
import { AuthError, createVoterSession, VOTER_COOKIE } from "@/lib/auth";
import { assertMutationAllowed } from "@/lib/csrf";
import { findClassmateByVoteCode } from "@/lib/election";
import { normalizeVoteCode } from "@/lib/vote-codes";
import {
  clearRateLimit,
  consumeRateLimit,
  voteCodeAttemptBucket,
} from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    assertMutationAllowed(request);

    const body = await request.json();
    const normalized = normalizeVoteCode(String(body.code ?? ""));
    if (normalized.length > 32) {
      return NextResponse.json({ error: "投票碼無效" }, { status: 401 });
    }

    // Per attempted code only — one invitee cannot lock out all voters.
    const codeBucket = voteCodeAttemptBucket(normalized);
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
    const status = e instanceof AuthError ? e.status : 500;
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "登入失敗" },
      { status },
    );
  }
}
