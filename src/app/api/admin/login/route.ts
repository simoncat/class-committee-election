import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE,
  adminPinConfigured,
  createAdminSession,
  pinMatches,
} from "@/lib/auth";
import {
  ADMIN_LOGIN_BUCKET,
  clearRateLimit,
  consumeRateLimit,
} from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    if (!adminPinConfigured()) {
      return NextResponse.json(
        {
          error:
            "伺服器尚未設定 ADMIN_PIN，無法登入。請在發布設定中綁定管理員密碼。",
        },
        { status: 503 },
      );
    }

    // Global counter — not keyed on client-controlled IP headers.
    const limit = await consumeRateLimit(ADMIN_LOGIN_BUCKET, {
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
    const pin = String(body.pin ?? "");
    if (!pinMatches(pin)) {
      return NextResponse.json({ error: "管理員密碼錯誤" }, { status: 401 });
    }

    await clearRateLimit(ADMIN_LOGIN_BUCKET);
    const token = await createAdminSession();
    const res = NextResponse.json({ ok: true });
    res.cookies.set(ADMIN_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 12,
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
