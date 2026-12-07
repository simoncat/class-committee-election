"use client";

import type { AppState } from "@/lib/types";
import { POSITION_MAP } from "@/lib/positions";

const statusLabel: Record<string, string> = {
  locked: "尚未開放",
  open: "投票中",
  closed: "已關閉計票",
  finalized: "已定案",
};

export function StatusBoard({ state }: { state: AppState }) {
  return (
    <section className="panel rounded-3xl p-5 sm:p-6 fade-up">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm tracking-[0.16em] text-[var(--gold)]">即時狀態</p>
          <h2 className="brand-serif mt-1 text-2xl text-[var(--jade-deep)]">
            {state.openPosition
              ? `目前開放：${POSITION_MAP[state.openPosition].label}`
              : "尚未開放投票職位"}
          </h2>
        </div>
        {state.openPosition && (
          <p className="text-sm text-[var(--ink-soft)]">
            席次 {POSITION_MAP[state.openPosition].seats}　｜　已投票{" "}
            {state.voteStats[state.openPosition]?.cast ?? 0} /{" "}
            {state.voteStats[state.openPosition]?.eligible ?? "—"}
          </p>
        )}
      </div>

      <div className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {state.positions.map((p) => {
          const st = state.states[p.key];
          const active = state.openPosition === p.key;
          return (
            <div
              key={p.key}
              className={`rounded-2xl px-4 py-3 ${
                active
                  ? "bg-[rgba(31,111,91,0.12)] ring-1 ring-[rgba(31,111,91,0.35)]"
                  : "bg-white/40"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-medium">{p.label}</span>
                <span className="text-xs text-[var(--ink-soft)]">{p.seats} 席</span>
              </div>
              <p className="mt-1 text-sm text-[var(--jade)]">{statusLabel[st]}</p>
            </div>
          );
        })}
      </div>

      {state.elected.length > 0 && (
        <div className="mt-6">
          <p className="text-sm font-medium text-[var(--ink)]">已當選</p>
          <ul className="mt-2 space-y-1 text-sm text-[var(--ink-soft)]">
            {state.elected.map((e) => (
              <li key={`${e.position_key}-${e.seat_rank}`}>
                {POSITION_MAP[e.position_key].label} #{e.seat_rank}　{e.name}（
                {e.vote_count} 票）
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
