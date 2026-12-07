"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { SiteChrome } from "@/components/SiteChrome";
import { StatusBoard } from "@/components/StatusBoard";
import type { AppState } from "@/lib/types";
import { POSITION_MAP } from "@/lib/positions";

const STORAGE_KEY = "banhui-voter-id";

export default function VotePage() {
  const [state, setState] = useState<AppState | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [classmateId, setClassmateId] = useState<number | "">("");
  const [selected, setSelected] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (id?: number) => {
    const q = id ? `?classmateId=${id}` : "";
    const res = await fetch(`/api/state${q}`, { cache: "no-store" });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "無法載入");
    setState(data);
  }, []);

  useEffect(() => {
    const saved = Number(localStorage.getItem(STORAGE_KEY) || 0);
    if (saved) setClassmateId(saved);
    load(saved || undefined).catch((e) => setError(e.message));
    const t = setInterval(() => {
      const id = Number(localStorage.getItem(STORAGE_KEY) || 0);
      load(id || undefined).catch(() => {});
    }, 5000);
    return () => clearInterval(t);
  }, [load]);

  const seats = state?.openPosition
    ? POSITION_MAP[state.openPosition].seats
    : 0;

  const me = useMemo(
    () => state?.classmates.find((c) => c.id === classmateId),
    [state, classmateId],
  );

  function pickIdentity(id: number) {
    setClassmateId(id);
    localStorage.setItem(STORAGE_KEY, String(id));
    setSelected([]);
    setMessage("");
    setError("");
    load(id).catch((e) => setError(e.message));
  }

  function toggleCandidate(id: number) {
    setSelected((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= seats) return prev;
      return [...prev, id];
    });
  }

  async function submitVote() {
    if (!state?.openPosition || !classmateId) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch("/api/vote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classmateId,
          positionKey: state.openPosition,
          candidateIds: selected,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "投票失敗");
      setMessage("投票成功，感謝參與！");
      setSelected([]);
      await load(Number(classmateId));
    } catch (e) {
      setError(e instanceof Error ? e.message : "投票失敗");
    } finally {
      setBusy(false);
    }
  }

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
            <h2 className="brand-serif text-2xl text-[var(--jade-deep)]">選擇身份</h2>
            <p className="mt-2 text-sm text-[var(--ink-soft)]">
              請點選自己的姓名／編號。每位同學每個職位只能投一次。
            </p>
            {state.classmates.length === 0 ? (
              <p className="mt-4 text-sm text-[var(--ink-soft)]">
                尚未匯入同學名單，請管理員先設置。
              </p>
            ) : (
              <div className="mt-4 grid max-h-64 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3 md:grid-cols-4">
                {state.classmates.map((c) => {
                  const elected = state.elected.some(
                    (e) => e.classmate_id === c.id,
                  );
                  const active = classmateId === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      disabled={elected}
                      onClick={() => pickIdentity(c.id)}
                      className={`rounded-xl px-3 py-2 text-left text-sm transition ${
                        active
                          ? "bg-[var(--jade)] text-white"
                          : elected
                            ? "cursor-not-allowed bg-white/30 text-gray-400"
                            : "bg-white/55 hover:bg-white/80"
                      }`}
                    >
                      <span className="block font-medium">{c.name}</span>
                      <span className="opacity-80">#{c.code}</span>
                      {elected && (
                        <span className="mt-1 block text-xs">已當選</span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {me && state.openPosition && (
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
