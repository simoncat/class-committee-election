import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE,
  createAdminSession,
  pinMatches,
} from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const pin = String(body.pin ?? "");
    if (!pinMatches(pin)) {
      return NextResponse.json({ error: "管理員密碼錯誤" }, { status: 401 });
    }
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
