import { NextResponse } from "next/server";
import { AuthError, requireAdmin } from "@/lib/auth";
import {
  listClassmatesAdmin,
  regenerateAllVoteCodes,
  regenerateVoteCodeFor,
} from "@/lib/election";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requireAdmin();
    const classmates = await listClassmatesAdmin();
    const url = new URL(request.url);
    if (url.searchParams.get("format") === "csv") {
      const lines = ["姓名,編號,投票碼"];
      for (const c of classmates) {
        lines.push(
          `${csvEscape(c.name)},${csvEscape(c.code)},${csvEscape(c.voteCode)}`,
        );
      }
      const body = "\uFEFF" + lines.join("\n") + "\n";
      return new NextResponse(body, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition":
            'attachment; filename="vote-codes.csv"',
        },
      });
    }
    return NextResponse.json({ classmates });
  } catch (e) {
    const status = e instanceof AuthError ? e.status : 500;
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "失敗" },
      { status },
    );
  }
}

export async function POST(request: Request) {
  try {
    await requireAdmin();
    const body = await request.json().catch(() => ({}));
    if (body.classmateId) {
      const voteCode = await regenerateVoteCodeFor(Number(body.classmateId));
      return NextResponse.json({ ok: true, voteCode });
    }
    const count = await regenerateAllVoteCodes();
    return NextResponse.json({ ok: true, count });
  } catch (e) {
    const status = e instanceof AuthError ? e.status : 400;
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "失敗" },
      { status },
    );
  }
}

function csvEscape(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}
