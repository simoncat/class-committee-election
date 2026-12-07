import { NextResponse } from "next/server";
import { getSnapshot, hasVoted } from "@/lib/election";
import { isAdminAuthenticated } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const classmateId = Number(url.searchParams.get("classmateId") || 0);
    const snapshot = await getSnapshot();
    const admin = await isAdminAuthenticated();
    let myVote: { voted: boolean } | null = null;
    if (classmateId && snapshot.openPosition) {
      myVote = {
        voted: await hasVoted(classmateId, snapshot.openPosition),
      };
    }
    return NextResponse.json({
      ...snapshot,
      isAdmin: admin,
      myVote,
      // hide detailed tallies from voters while open unless admin
      tallies:
        admin ||
        snapshot.openPosition == null ||
        snapshot.states[snapshot.openPosition] === "closed" ||
        snapshot.states[snapshot.openPosition] === "finalized"
          ? snapshot.tallies
          : snapshot.tallies.map((t) => ({
              ...t,
              votes: null as number | null,
            })),
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "讀取失敗" },
      { status: 500 },
    );
  }
}
