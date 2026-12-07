import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { destroyVoterSession, VOTER_COOKIE } from "@/lib/auth";

export async function POST() {
  const jar = await cookies();
  const token = jar.get(VOTER_COOKIE)?.value;
  if (token) await destroyVoterSession(token);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(VOTER_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return res;
}
