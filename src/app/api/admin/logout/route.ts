import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { ADMIN_COOKIE, destroyAdminSession } from "@/lib/auth";

export async function POST() {
  const jar = await cookies();
  const token = jar.get(ADMIN_COOKIE)?.value;
  if (token) await destroyAdminSession(token);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
  return res;
}
