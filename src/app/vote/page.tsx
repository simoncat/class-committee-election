"use client";

import { useCallback, useEffect, useState } from "react";
import { SiteChrome } from "@/components/SiteChrome";
import { StatusBoard } from "@/components/StatusBoard";
import type { AppState } from "@/lib/types";
import { POSITION_MAP } from "@/lib/positions";

export default function VotePage() {
  const [state, setState] = useState<AppState | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [voteCode, setVoteCode] = useState("");
  const [selected, setSelected] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/state", { cache: "no-store" });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "無法載入");
    setState(data);
  }, []);

  useEffect(() => {
    load().catch((e) => setError(e.message));
    const t = setInterval(() => load().catch(() => {}), 5000);
    return () => clearInterval(t);
  }, [load]);

  const seats = state?.openPosition
    ? POSITION_MAP[state.openPosition].seats
    : 0;

  async function loginWithCode() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch("/api/voter/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: voteCode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "登入失敗");
      setVoteCode("");
      setSelected([]);
      setMessage(`已確認身份：${data.voter.name}`);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "登入失敗");
    } finally {
      setBusy(false);
    }
  }

  async function logoutVoter() {
    await fetch("/api/voter/logout", { method: "POST" });
    setSelected([]);
    setMessage("已登出投票身份");
    await load();
  }

  function toggleCandidate(id: number) {
    setSelected((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= seats) return prev;
      return [...prev, id];
    });
  }

  async function submitVote() {
    if (!state?.openPosition || !state.voter) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch("/api/vote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          positionKey: state.openPosition,
          candidateIds: selected,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "投票失敗");
      setMessage("投票成功，感謝參與！");
      setSelected([]);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "投票失敗");
    } finally {
      setBusy(false);
    }
  }

  const me = state?.voter ?? null;
  const electedSelf =
    me && state ? state.elected.some((e) => e.classmate_id === me.id) : false;

  return (
    <SiteChrome title="同學投票">
      {error && (
        <p className="mb-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {message && (
        <p className="mb-4 rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {message}
        </p>
      )}

      {!state ? (
        <p className="text-[var(--ink-soft)]">載入中…</p>
      ) : (
        <div className="space-y-6">
          <StatusBoard state={state} />

          <section className="panel rounded-3xl p-5 sm:p-6 fade-up">
            <h2 className="brand-serif text-2xl text-[var(--jade-deep)]">
              輸入個人投票碼
            </h2>
            <p className="mt-2 text-sm text-[var(--ink-soft)]">
              請輸入管理員發給你的個人投票碼（不是學號／編號）。每位同學每個職位只能投一次。
            </p>
            {me ? (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white/55 px-4 py-3">
                <p className="text-sm">
                  目前身份：
                  <span className="ml-1 font-medium">
                    {me.name} #{me.code}
                  </span>
                  {electedSelf && (
                    <span className="ml-2 text-[var(--ink-soft)]">（已當選）</span>
                  )}
                </p>
                <button
                  type="button"
                  className="btn btn-ghost px-3 py-1.5 text-sm"
                  onClick={logoutVoter}
                >
                  更換身份
                </button>
              </div>
            ) : (
              <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                <input
                  className="w-full rounded-2xl border border-[rgba(31,111,91,0.2)] bg-white/70 px-4 py-3 font-mono tracking-widest outline-none focus:ring-2 focus:ring-[var(--jade)]"
                  placeholder="輸入 8 碼投票碼"
                  value={voteCode}
                  autoComplete="one-time-code"
                  onChange={(e) => setVoteCode(e.target.value.toUpperCase())}
                  onKeyDown={(e) => e.key === "Enter" && voteCode && loginWithCode()}
                />
                <button
                  type="button"
                  className="btn btn-primary shrink-0"
                  disabled={busy || !voteCode.trim()}
                  onClick={loginWithCode}
                >
                  確認身份
                </button>
              </div>
            )}
          </section>

          {me && !electedSelf && state.openPosition && (
            <section className="panel rounded-3xl p-5 sm:p-6 fade-up">
              <h2 className="brand-serif text-2xl text-[var(--jade-deep)]">
                投票：{POSITION_MAP[state.openPosition].label}
              </h2>
              <p className="mt-2 text-sm text-[var(--ink-soft)]">
                你好，{me.name}。本職可選最多 {seats}{" "}
                位候選人（多議席多票制）。目前已選 {selected.length}/{seats}。
              </p>

              {state.states[state.openPosition] !== "open" ? (
                <p className="mt-4 text-sm text-[var(--ink-soft)]">
                  此職位目前未開放投票（可能已關閉計票）。
                </p>
              ) : state.myVote?.voted ? (
                <p className="mt-4 rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                  你已完成此職位投票。
                </p>
              ) : state.nominees.length === 0 ? (
                <p className="mt-4 text-sm text-[var(--ink-soft)]">
                  本輪尚無候選人（請確認偏好志願設置）。
                </p>
              ) : (
                <>
                  <div className="mt-4 grid gap-2 sm:grid-cols-2">
                    {state.nominees.map((n) => {
                      const on = selected.includes(n.id);
                      return (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => toggleCandidate(n.id)}
                          className={`rounded-2xl px-4 py-3 text-left transition ${
                            on
                              ? "bg-[rgba(184,146,58,0.2)] ring-2 ring-[var(--gold)]"
                              : "bg-white/55 hover:bg-white/80"
                          }`}
                        >
                          <span className="font-medium">{n.name}</span>
                          <span className="ml-2 text-sm text-[var(--ink-soft)]">
                            #{n.code}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary mt-5"
                    disabled={busy || selected.length === 0}
                    onClick={submitVote}
                  >
                    {busy ? "送出中…" : "確認投票"}
                  </button>
                </>
              )}
            </section>
          )}

          {me && electedSelf && (
            <p className="rounded-2xl bg-white/50 px-4 py-3 text-sm text-[var(--ink-soft)]">
              你已當選其他職位，無需再投票。
            </p>
          )}

          {state.openPosition &&
            state.states[state.openPosition] === "closed" &&
            state.tallies.some((t) => t.votes != null) && (
              <section className="panel rounded-3xl p-5 sm:p-6">
                <h2 className="brand-serif text-2xl text-[var(--jade-deep)]">
                  計票結果（關閉後公開）
                </h2>
                <ul className="mt-4 space-y-2">
                  {state.tallies.map((t, i) => (
                    <li
                      key={t.candidateId}
                      className="flex justify-between rounded-xl bg-white/50 px-4 py-2 text-sm"
                    >
                      <span>
                        {i + 1}. {t.name}
                      </span>
                      <span>{t.votes} 票</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
        </div>
      )}
    </SiteChrome>
  );
}
