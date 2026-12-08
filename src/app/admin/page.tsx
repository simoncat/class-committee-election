"use client";

import { useCallback, useEffect, useState } from "react";
import { SiteChrome } from "@/components/SiteChrome";
import { StatusBoard } from "@/components/StatusBoard";
import type { AppState, ClientClassmate, IssuedVoteCode } from "@/lib/types";
import { POSITIONS, preferenceLabels, type PositionKey } from "@/lib/positions";

type Draft = {
  id?: number;
  name: string;
  code: string;
  preferences: string[];
};

const emptyDraft = (): Draft => ({
  name: "",
  code: "",
  preferences: ["", "", "", "", "", ""],
});

function downloadIssuedCsv(issued: IssuedVoteCode[]) {
  const lines = ["姓名,編號,投票碼"];
  for (const c of issued) {
    const esc = (v: string) =>
      /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
    lines.push(`${esc(c.name)},${esc(c.code)},${esc(c.voteCode)}`);
  }
  const blob = new Blob(["\uFEFF" + lines.join("\n") + "\n"], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "vote-codes.csv";
  a.click();
  URL.revokeObjectURL(url);
}

export default function AdminPage() {
  const [state, setState] = useState<AppState | null>(null);
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [csvText, setCsvText] = useState("");
  const [draft, setDraft] = useState<Draft>(emptyDraft());
  const [busy, setBusy] = useState(false);
  const [finalizePick, setFinalizePick] = useState<number[]>([]);
  const [issuedCodes, setIssuedCodes] = useState<IssuedVoteCode[] | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/state", { cache: "no-store" });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "無法載入");
    setState(data);
  }, []);

  useEffect(() => {
    load().catch((e) => setError(e.message));
    const t = setInterval(() => load().catch(() => {}), 4000);
    return () => clearInterval(t);
  }, [load]);

  async function login() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "登入失敗");
      setMessage("管理員已登入");
      setPin("");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "登入失敗");
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    setMessage("已登出");
    await load();
  }

  async function saveClassmate() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/admin/classmates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: draft.id,
          name: draft.name,
          code: draft.code,
          preferences: draft.preferences.filter(Boolean),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "儲存失敗");
      if (Array.isArray(data.issued) && data.issued.length > 0) {
        setIssuedCodes(data.issued);
        setMessage("同學已新增；請立即下載或抄寫投票碼（只顯示一次）");
      } else {
        setMessage("同學資料已儲存");
      }
      setDraft(emptyDraft());
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "儲存失敗");
    } finally {
      setBusy(false);
    }
  }

  async function importCsv() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/admin/classmates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "csv", csv: csvText }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "匯入失敗");
      if (Array.isArray(data.issued)) setIssuedCodes(data.issued);
      setMessage(
        `已匯入 ${data.count} 位同學；請立即下載投票碼 CSV（明文只出現這一次）`,
      );
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "匯入失敗");
    } finally {
      setBusy(false);
    }
  }

  async function removeClassmate(id: number) {
    if (!confirm("確定刪除此同學？")) return;
    const res = await fetch("/api/admin/classmates", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "刪除失敗");
      return;
    }
    await load();
  }

  async function regenerateCodes(classmateId?: number) {
    if (
      !confirm(
        classmateId
          ? "重發此同學的投票碼？舊碼立即失效。"
          : "重發所有同學的投票碼？舊碼立即失效。",
      )
    ) {
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/admin/vote-codes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(classmateId ? { classmateId } : {}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "重發失敗");
      if (Array.isArray(data.issued)) setIssuedCodes(data.issued);
      setMessage(
        classmateId
          ? "已重發個人投票碼（請立即抄寫，只顯示一次）"
          : `已重發 ${data.count} 組投票碼（請立即下載，只顯示一次）`,
      );
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "重發失敗");
    } finally {
      setBusy(false);
    }
  }

  function editClassmate(c: ClientClassmate) {
    const prefs = [...preferenceLabels(c.preferences)];
    while (prefs.length < 6) prefs.push("");
    setDraft({
      id: c.id,
      name: c.name,
      code: c.code,
      preferences: prefs.slice(0, 6),
    });
  }

  async function positionAction(
    action: string,
    positionKey?: PositionKey,
    selectedIds?: number[],
  ) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch("/api/admin/position", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, positionKey, selectedIds }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "操作失敗");
      setMessage(
        action === "finalize"
          ? "已定案，可開啟下一職位"
          : action === "reset"
            ? "選舉已重設"
            : "操作成功",
      );
      setFinalizePick([]);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "操作失敗");
    } finally {
      setBusy(false);
    }
  }

  function toggleFinalize(id: number, seats: number) {
    setFinalizePick((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= seats) return prev;
      return [...prev, id];
    });
  }

  if (!state) {
    return (
      <SiteChrome title="管理後台">
        <p>載入中…</p>
      </SiteChrome>
    );
  }

  if (!state.isAdmin) {
    return (
      <SiteChrome title="管理後台">
        <section className="panel mx-auto max-w-md rounded-3xl p-6 fade-up">
          <h2 className="brand-serif text-3xl text-[var(--jade-deep)]">管理員登入</h2>
          <p className="mt-3 text-sm leading-relaxed text-[var(--ink-soft)]">
            {state.adminPinConfigured
              ? "請輸入已設定的管理員密碼。連續錯誤會暫時鎖定登入。"
              : "伺服器尚未設定管理員密碼（ADMIN_PIN），無法登入。請先在發布／機密設定中綁定。"}
          </p>
          <input
            type="password"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            className="mt-5 w-full rounded-2xl border border-[rgba(31,111,91,0.2)] bg-white/70 px-4 py-3 outline-none focus:ring-2 focus:ring-[var(--jade)]"
            placeholder="輸入管理員密碼"
            disabled={!state.adminPinConfigured}
            onKeyDown={(e) => e.key === "Enter" && pin && login()}
          />
          {error && <p className="mt-3 text-sm text-red-700">{error}</p>}
          <button
            type="button"
            className="btn btn-primary mt-5 w-full"
            disabled={busy || !pin || !state.adminPinConfigured}
            onClick={login}
          >
            登入
          </button>
        </section>
      </SiteChrome>
    );
  }

  const openKey = state.openPosition;
  const openSeats = openKey ? POSITIONS.find((p) => p.key === openKey)!.seats : 0;

  return (
    <SiteChrome title="管理後台">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[var(--jade)]">已登入管理員</p>
        <button type="button" className="btn btn-ghost px-3 py-1.5 text-sm" onClick={logout}>
          登出
        </button>
      </div>

      {error && (
        <p className="mb-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
      )}
      {message && (
        <p className="mb-4 rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {message}
        </p>
      )}

      <div className="space-y-6">
        <StatusBoard state={state} />

        <section className="panel rounded-3xl p-5 sm:p-6 fade-up">
          <h2 className="brand-serif text-2xl text-[var(--jade-deep)]">職位控制</h2>
          <p className="mt-2 text-sm text-[var(--ink-soft)]">
            依序開放 → 關閉計票 → 定案。定案後才能開下一個職位。平票時可手動勾選當選者。
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {POSITIONS.map((p) => {
              const st = state.states[p.key];
              return (
                <div key={p.key} className="rounded-2xl bg-white/50 px-3 py-3 text-sm">
                  <p className="font-medium">
                    {p.label}{" "}
                    <span className="text-[var(--ink-soft)]">({st})</span>
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {st === "locked" && (
                      <button
                        type="button"
                        className="btn btn-primary px-3 py-1 text-xs"
                        disabled={busy}
                        onClick={() => positionAction("open", p.key)}
                      >
                        開放
                      </button>
                    )}
                    {st === "open" && (
                      <button
                        type="button"
                        className="btn btn-gold px-3 py-1 text-xs"
                        disabled={busy}
                        onClick={() => positionAction("close", p.key)}
                      >
                        關閉計票
                      </button>
                    )}
                    {st === "closed" && (
                      <>
                        <button
                          type="button"
                          className="btn btn-ghost px-3 py-1 text-xs"
                          disabled={busy}
                          onClick={() => positionAction("reopen", p.key)}
                        >
                          重開投票
                        </button>
                        <button
                          type="button"
                          className="btn btn-primary px-3 py-1 text-xs"
                          disabled={busy}
                          onClick={() =>
                            positionAction(
                              "finalize",
                              p.key,
                              finalizePick.length === p.seats
                                ? finalizePick
                                : undefined,
                            )
                          }
                        >
                          定案（前 {p.seats} 名）
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {openKey && state.tallies.length > 0 && (
            <div className="mt-5">
              <h3 className="font-medium">本輪得票 / 定案勾選</h3>
              <ul className="mt-2 space-y-2">
                {state.tallies.map((t) => (
                  <li
                    key={t.candidateId}
                    className="flex items-center justify-between rounded-xl bg-white/55 px-3 py-2 text-sm"
                  >
                    <label className="flex items-center gap-2">
                      {state.states[openKey] === "closed" && (
                        <input
                          type="checkbox"
                          checked={finalizePick.includes(t.candidateId)}
                          onChange={() => toggleFinalize(t.candidateId, openSeats)}
                        />
                      )}
                      <span>
                        {t.name} #{t.code}
                      </span>
                    </label>
                    <span>{t.votes ?? "—"} 票</span>
                  </li>
                ))}
              </ul>
              {state.states[openKey] === "closed" && (
                <p className="mt-2 text-xs text-[var(--ink-soft)]">
                  可勾選剛好 {openSeats} 位後按定案；不勾選則依得票自動取前 {openSeats}{" "}
                  名（平票以編號排序）。
                </p>
              )}
            </div>
          )}

          <button
            type="button"
            className="btn btn-ghost mt-5 text-sm"
            disabled={busy}
            onClick={() => {
              if (confirm("重設所有投票與定案結果，但保留同學名單？")) {
                positionAction("reset");
              }
            }}
          >
            重設選舉（保留名單）
          </button>
        </section>

        <section className="panel rounded-3xl p-5 sm:p-6 fade-up">
          <h2 className="brand-serif text-2xl text-[var(--jade-deep)]">同學與偏好志願</h2>
          <p className="mt-2 text-sm text-[var(--ink-soft)]">
            每位同學可填最多 6 個職位偏好（優先順序）。目前名單{" "}
            {state.classmates.length} 人。
          </p>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <input
              className="rounded-xl border border-[rgba(31,111,91,0.2)] bg-white/70 px-3 py-2"
              placeholder="姓名"
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
            <input
              className="rounded-xl border border-[rgba(31,111,91,0.2)] bg-white/70 px-3 py-2"
              placeholder="編號（如 01）"
              value={draft.code}
              onChange={(e) => setDraft({ ...draft, code: e.target.value })}
            />
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            {draft.preferences.map((pref, i) => (
              <select
                key={i}
                className="rounded-xl border border-[rgba(31,111,91,0.2)] bg-white/70 px-3 py-2 text-sm"
                value={pref}
                onChange={(e) => {
                  const next = [...draft.preferences];
                  next[i] = e.target.value;
                  setDraft({ ...draft, preferences: next });
                }}
              >
                <option value="">偏好 {i + 1}（可空）</option>
                {POSITIONS.map((p) => (
                  <option key={p.key} value={p.label}>
                    {p.label}
                  </option>
                ))}
              </select>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy || !draft.name || !draft.code}
              onClick={saveClassmate}
            >
              {draft.id ? "更新同學" : "新增同學"}
            </button>
            {draft.id && (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setDraft(emptyDraft())}
              >
                取消編輯
              </button>
            )}
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-gold px-4 py-2 text-sm"
              disabled={!issuedCodes?.length}
              onClick={() => issuedCodes && downloadIssuedCsv(issuedCodes)}
            >
              下載本次投票碼 CSV
            </button>
            <button
              type="button"
              className="btn btn-ghost px-4 py-2 text-sm"
              disabled={busy || state.classmates.length === 0}
              onClick={() => regenerateCodes()}
            >
              全部重發投票碼
            </button>
          </div>
          <p className="mt-2 text-xs text-[var(--ink-soft)]">
            系統只保存投票碼雜湊；明文僅在產生／重發當下顯示一次。請立即下載並私下發給同學。
          </p>

          {issuedCodes && issuedCodes.length > 0 && (
            <div className="mt-4 max-h-48 overflow-auto rounded-2xl bg-amber-50/80 p-3">
              <p className="mb-2 text-sm font-medium text-amber-900">
                本次產生的投票碼（離開或重新整理後無法再查看）
              </p>
              <ul className="space-y-1 font-mono text-xs text-amber-950">
                {issuedCodes.map((c) => (
                  <li key={c.id}>
                    {c.name} #{c.code} → {c.voteCode}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="mt-5 max-h-80 overflow-auto">
            <table className="w-full min-w-[36rem] text-left text-sm">
              <thead>
                <tr className="border-b border-[rgba(31,111,91,0.15)] text-[var(--ink-soft)]">
                  <th className="py-2 pr-2">編號</th>
                  <th className="py-2 pr-2">姓名</th>
                  <th className="py-2 pr-2">投票碼狀態</th>
                  <th className="py-2 pr-2">偏好</th>
                  <th className="py-2">操作</th>
                </tr>
              </thead>
              <tbody>
                {state.classmates.map((c) => (
                  <tr key={c.id} className="border-b border-[rgba(31,111,91,0.08)]">
                    <td className="py-2 pr-2">{c.code}</td>
                    <td className="py-2 pr-2">{c.name}</td>
                    <td className="py-2 pr-2 text-xs">
                      {c.hasVoteCode ? "已發放（雜湊已存）" : "尚未發放"}
                    </td>
                    <td className="py-2 pr-2">
                      {preferenceLabels(c.preferences).join(" → ") || "—"}
                    </td>
                    <td className="py-2">
                      <button
                        type="button"
                        className="mr-2 text-[var(--jade)]"
                        onClick={() => editClassmate(c)}
                      >
                        編輯
                      </button>
                      <button
                        type="button"
                        className="mr-2 text-[var(--jade)]"
                        onClick={() => regenerateCodes(c.id)}
                      >
                        重發碼
                      </button>
                      <button
                        type="button"
                        className="text-red-700"
                        onClick={() => removeClassmate(c.id)}
                      >
                        刪
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel rounded-3xl p-5 sm:p-6 fade-up">
          <h2 className="brand-serif text-2xl text-[var(--jade-deep)]">CSV 匯入</h2>
          <p className="mt-2 text-sm leading-relaxed text-[var(--ink-soft)]">
            格式：<code>姓名,編號,偏好1,偏好2,...</code>。職位請用中文：主席、副主席、秘書、財務、康樂、公關。匯入會覆寫現有名單（僅限選舉尚未開始）。
          </p>
          <a
            href="/api/sample-csv"
            className="mt-3 inline-block text-sm font-medium text-[var(--jade)] underline"
          >
            下載範例 CSV（25 人）
          </a>
          <textarea
            className="mt-4 h-40 w-full rounded-2xl border border-[rgba(31,111,91,0.2)] bg-white/70 p-3 font-mono text-xs"
            placeholder="貼上 CSV 內容…"
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
          />
          <button
            type="button"
            className="btn btn-gold mt-3"
            disabled={busy || !csvText.trim()}
            onClick={importCsv}
          >
            匯入 CSV
          </button>
        </section>
      </div>
    </SiteChrome>
  );
}
