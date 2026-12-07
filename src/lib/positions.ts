export type PositionKey =
  | "chair"
  | "vice"
  | "secretary"
  | "treasurer"
  | "recreation"
  | "pr";

export type PositionDef = {
  key: PositionKey;
  label: string;
  seats: number;
  order: number;
};

export const POSITIONS: PositionDef[] = [
  { key: "chair", label: "主席", seats: 2, order: 0 },
  { key: "vice", label: "副主席", seats: 4, order: 1 },
  { key: "secretary", label: "秘書", seats: 2, order: 2 },
  { key: "treasurer", label: "財務", seats: 2, order: 3 },
  { key: "recreation", label: "康樂", seats: 2, order: 4 },
  { key: "pr", label: "公關", seats: 2, order: 5 },
];

export const POSITION_MAP = Object.fromEntries(
  POSITIONS.map((p) => [p.key, p]),
) as Record<PositionKey, PositionDef>;

export const LABEL_TO_KEY: Record<string, PositionKey> = Object.fromEntries(
  POSITIONS.flatMap((p) => [
    [p.label, p.key],
    [p.key, p.key],
  ]),
) as Record<string, PositionKey>;

export type PositionStatus =
  | "locked"
  | "open"
  | "closed"
  | "finalized";

export function parsePreferenceList(raw: unknown): PositionKey[] {
  if (!Array.isArray(raw)) return [];
  const out: PositionKey[] = [];
  const seen = new Set<PositionKey>();
  for (const item of raw) {
    const text = String(item ?? "").trim();
    if (!text) continue;
    const key = LABEL_TO_KEY[text] ?? LABEL_TO_KEY[text.toLowerCase()];
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(key);
    if (out.length >= 6) break;
  }
  return out;
}

export function preferenceLabels(keys: PositionKey[]): string[] {
  return keys.map((k) => POSITION_MAP[k]?.label ?? k);
}
