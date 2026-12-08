import { NextResponse } from "next/server";
import { AuthError, requireAdmin } from "@/lib/auth";
import { assertMutationAllowed } from "@/lib/csrf";
import {
  listClassmatesAdmin,
  regenerateAllVoteCodes,
  regenerateVoteCodeFor,
} from "@/lib/election";

export const dynamic = "force-dynamic";

/** Status only — plaintext codes are never stored or re-fetched. */
export async function GET() {
  try {
    await requireAdmin();
    const classmates = await listClassmatesAdmin();
    return NextResponse.json({
      classmates: classmates.map((c) => ({
        id: c.id,
        name: c.name,
        code: c.code,
        hasVoteCode: c.hasVoteCode,
      })),
    });
  } catch (e) {
    const status = e instanceof AuthError ? e.status : 500;
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "失敗" },
      { status },
    );
  }
}

/** Issue new codes; plaintext returned once in this response only. */
export async function POST(request: Request) {
  try {
    assertMutationAllowed(request);
    await requireAdmin();
    const body = await request.json().catch(() => ({}));
    if (body.classmateId) {
      const issued = await regenerateVoteCodeFor(Number(body.classmateId));
      return NextResponse.json({
        ok: true,
        issued: [issued],
        voteCode: issued.voteCode,
      });
    }
    const issued = await regenerateAllVoteCodes();
    return NextResponse.json({ ok: true, count: issued.length, issued });
  } catch (e) {
    const status = e instanceof AuthError ? e.status : 400;
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "失敗" },
      { status },
    );
  }
}
