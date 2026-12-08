import { NextResponse } from "next/server";
import { AuthError, requireVoter } from "@/lib/auth";
import { assertMutationAllowed } from "@/lib/csrf";
import { castVote } from "@/lib/election";
import { POSITION_MAP, type PositionKey } from "@/lib/positions";

export async function POST(request: Request) {
  try {
    assertMutationAllowed(request);
    const classmateId = await requireVoter();
    const body = await request.json();
    const positionKey = body.positionKey as PositionKey;
    const candidateIds = Array.isArray(body.candidateIds)
      ? body.candidateIds.map((n: unknown) => Number(n)).filter(Number.isFinite)
      : [];
    if (!positionKey || !POSITION_MAP[positionKey]) {
      return NextResponse.json({ error: "參數不完整" }, { status: 400 });
    }
    if (candidateIds.length > 16) {
      return NextResponse.json({ error: "參數不完整" }, { status: 400 });
    }
    await castVote(classmateId, positionKey, candidateIds);
    return NextResponse.json({ ok: true });
  } catch (e) {
    const status = e instanceof AuthError ? e.status : 400;
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "投票失敗" },
      { status },
    );
  }
}
