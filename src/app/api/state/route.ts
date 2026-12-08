import { NextResponse } from "next/server";
import {
  adminPinConfigured,
  getVoterClassmateId,
  isAdminAuthenticated,
} from "@/lib/auth";
import {
  getClassmateById,
  getSnapshot,
  hasVoted,
  listClassmatesAdmin,
} from "@/lib/election";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const snapshot = await getSnapshot();
    const admin = await isAdminAuthenticated();
    const voterId = await getVoterClassmateId();

    let classmates = snapshot.classmates.map((c) => ({
      id: c.id,
      name: c.name,
      code: c.code,
      preferences: c.preferences,
    }));

    if (admin) {
      const adminList = await listClassmatesAdmin();
      classmates = adminList.map((c) => ({
        id: c.id,
        name: c.name,
        code: c.code,
        preferences: c.preferences,
        hasVoteCode: c.hasVoteCode,
      }));
    }

    let voter: { id: number; name: string; code: string } | null = null;
    let myVote: { voted: boolean } | null = null;
    if (voterId) {
      const me = await getClassmateById(voterId);
      if (me) {
        voter = { id: me.id, name: me.name, code: me.code };
        if (snapshot.openPosition) {
          myVote = {
            voted: await hasVoted(voterId, snapshot.openPosition),
          };
        }
      }
    }

    return NextResponse.json({
      ...snapshot,
      classmates,
      isAdmin: admin,
      myVote,
      voter,
      adminPinConfigured: adminPinConfigured(),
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
