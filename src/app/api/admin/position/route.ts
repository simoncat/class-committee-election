import { NextResponse } from "next/server";
import { AuthError, requireAdmin } from "@/lib/auth";
import { assertMutationAllowed } from "@/lib/csrf";
import {
  closePosition,
  finalizePosition,
  openPosition,
  reopenPosition,
  resetElection,
} from "@/lib/election";
import { POSITION_MAP, type PositionKey } from "@/lib/positions";

export async function POST(request: Request) {
  try {
    assertMutationAllowed(request);
    await requireAdmin();
    const body = await request.json();
    const action = String(body.action ?? "");
    const key = body.positionKey as PositionKey;

    if (action === "reset") {
      await resetElection(Boolean(body.keepClassmates ?? true));
      return NextResponse.json({ ok: true });
    }
    if (!key || !POSITION_MAP[key]) {
      return NextResponse.json({ error: "缺少職位" }, { status: 400 });
    }
    if (action === "open") await openPosition(key);
    else if (action === "close") await closePosition(key);
    else if (action === "reopen") await reopenPosition(key);
    else if (action === "finalize") {
      const selectedIds = Array.isArray(body.selectedIds)
        ? body.selectedIds.map((n: unknown) => Number(n)).filter(Number.isFinite)
        : undefined;
      const elected = await finalizePosition(key, selectedIds);
      return NextResponse.json({ ok: true, elected });
    } else {
      return NextResponse.json({ error: "未知操作" }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    const status = e instanceof AuthError ? e.status : 400;
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "失敗" },
      { status },
    );
  }
}
