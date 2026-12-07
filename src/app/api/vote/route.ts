import { NextResponse } from "next/server";
import { AuthError, requireVoter } from "@/lib/auth";
import { castVote } from "@/lib/election";
import type { PositionKey } from "@/lib/positions";

export async function POST(request: Request) {
  try {
    const classmateId = await requireVoter();
    const body = await request.json();
    const positionKey = body.positionKey as PositionKey;
    const candidateIds = Array.isArray(body.candidateIds)
      ? body.candidateIds.map((n: unknown) => Number(n))
      : [];
    if (!positionKey) {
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
