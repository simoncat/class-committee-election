import { NextResponse } from "next/server";
import { createVoterSession, VOTER_COOKIE } from "@/lib/auth";
import { findClassmateByVoteCode } from "@/lib/election";
import {
  clearRateLimit,
  clientIp,
  consumeRateLimit,
} from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    const ip = clientIp(request);
    const limit = await consumeRateLimit(`voter-login:${ip}`, {
      maxAttempts: 8,
      windowMs: 15 * 60 * 1000,
      lockMs: 15 * 60 * 1000,
    });
    if (!limit.ok) {
      return NextResponse.json(
        { error: limit.message },
        {
          status: 429,
          headers: { "Retry-After": String(limit.retryAfterSec) },
        },
      );
    }

    const body = await request.json();
    const classmate = await findClassmateByVoteCode(String(body.code ?? ""));
    if (!classmate) {
      return NextResponse.json({ error: "投票碼無效" }, { status: 401 });
    }

    await clearRateLimit(`voter-login:${ip}`);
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
