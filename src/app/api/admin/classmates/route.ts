import { NextResponse } from "next/server";
import { AuthError, requireAdmin } from "@/lib/auth";
import {
  deleteClassmate,
  listClassmates,
  replaceClassmates,
  upsertClassmate,
} from "@/lib/election";
import { parseClassmateCsv } from "@/lib/csv";
import { parsePreferenceList } from "@/lib/positions";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireAdmin();
    return NextResponse.json({ classmates: await listClassmates() });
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
    const body = await request.json();
    if (body.mode === "csv") {
      const rows = parseClassmateCsv(String(body.csv ?? ""));
      if (rows.length === 0) {
        return NextResponse.json({ error: "CSV 沒有資料" }, { status: 400 });
      }
      await replaceClassmates(rows);
      return NextResponse.json({ ok: true, count: rows.length });
    }
    if (body.mode === "replace") {
      const entries = (body.entries ?? []).map(
        (e: { name: string; code: string; preferences: unknown }) => ({
          name: String(e.name).trim(),
          code: String(e.code).trim(),
          preferences: parsePreferenceList(e.preferences),
        }),
      );
      if (entries.some((e: { name: string; code: string }) => !e.name || !e.code)) {
        return NextResponse.json(
          { error: "姓名與編號皆必填" },
          { status: 400 },
        );
      }
      await replaceClassmates(entries);
      return NextResponse.json({ ok: true, count: entries.length });
    }
    await upsertClassmate({
      id: body.id ? Number(body.id) : undefined,
      name: String(body.name ?? "").trim(),
      code: String(body.code ?? "").trim(),
      preferences: parsePreferenceList(body.preferences),
    });
    return NextResponse.json({ ok: true });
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
