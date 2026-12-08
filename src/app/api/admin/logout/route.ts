import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { ADMIN_COOKIE, destroyAdminSession } from "@/lib/auth";
import { assertMutationAllowed } from "@/lib/csrf";

export async function POST(request: Request) {
  try {
    assertMutationAllowed(request);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "拒絕跨站請求" },
      { status: 401 },
    );
  }
  const jar = await cookies();
  const token = jar.get(ADMIN_COOKIE)?.value;
  if (token) await destroyAdminSession(token);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
    secure: process.env.NODE_ENV === "production",
  });
  return res;
}
