import { NextResponse } from "next/server";
import { AuthError, requireAdmin } from "@/lib/auth";
import { assertMutationAllowed } from "@/lib/csrf";
import {
  deleteClassmate,
  listClassmatesAdmin,
  replaceClassmates,
  upsertClassmate,
} from "@/lib/election";
import { parseClassmateCsv } from "@/lib/csv";
import { parsePreferenceList } from "@/lib/positions";

export const dynamic = "force-dynamic";

const MAX_CSV_CHARS = 100_000;

export async function GET() {
  try {
    await requireAdmin();
    return NextResponse.json({ classmates: await listClassmatesAdmin() });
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
    assertMutationAllowed(request);
    await requireAdmin();
    const body = await request.json();
    if (body.mode === "csv") {
      const csv = String(body.csv ?? "");
      if (csv.length > MAX_CSV_CHARS) {
        return NextResponse.json(
          { error: "CSV 內容過長" },
          { status: 400 },
        );
      }
      const rows = parseClassmateCsv(csv);
      if (rows.length === 0) {
        return NextResponse.json({ error: "CSV 沒有資料" }, { status: 400 });
      }
      if (rows.length > 200) {
        return NextResponse.json(
          { error: "一次最多匯入 200 位同學" },
          { status: 400 },
        );
      }
      const issued = await replaceClassmates(rows);
      return NextResponse.json({
        ok: true,
        count: issued.length,
        issued,
      });
    }
    if (body.mode === "replace") {
      const entries = (body.entries ?? []).map(
        (e: { name: string; code: string; preferences: unknown }) => ({
          name: String(e.name).trim().slice(0, 80),
          code: String(e.code).trim().slice(0, 32),
          preferences: parsePreferenceList(e.preferences),
        }),
      );
      if (entries.length > 200) {
        return NextResponse.json(
          { error: "一次最多匯入 200 位同學" },
          { status: 400 },
        );
      }
      if (entries.some((e: { name: string; code: string }) => !e.name || !e.code)) {
        return NextResponse.json(
          { error: "姓名與編號皆必填" },
          { status: 400 },
        );
      }
      const issued = await replaceClassmates(entries);
      return NextResponse.json({
        ok: true,
        count: issued.length,
        issued,
      });
    }
    const issued = await upsertClassmate({
      id: body.id ? Number(body.id) : undefined,
      name: String(body.name ?? "").trim().slice(0, 80),
      code: String(body.code ?? "").trim().slice(0, 32),
      preferences: parsePreferenceList(body.preferences),
    });
    return NextResponse.json({ ok: true, issued: issued ? [issued] : [] });
  } catch (e) {
    const status = e instanceof AuthError ? e.status : 400;
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "失敗" },
      { status },
    );
  }
}

export async function DELETE(request: Request) {
  try {
    assertMutationAllowed(request);
    await requireAdmin();
    const body = await request.json();
    await deleteClassmate(Number(body.id));
    return NextResponse.json({ ok: true });
  } catch (e) {
    const status = e instanceof AuthError ? e.status : 400;
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "失敗" },
      { status },
    );
  }
}
