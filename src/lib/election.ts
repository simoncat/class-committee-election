import { sql } from "./db";
import {
  POSITIONS,
  POSITION_MAP,
  type PositionKey,
  type PositionStatus,
  parsePreferenceList,
} from "./positions";
import {
  generateVoteCode,
  hashVoteCode,
  normalizeVoteCode,
} from "./vote-codes";

export type Classmate = {
  id: number;
  name: string;
  code: string;
  preferences: PositionKey[];
};

export type ClassmateAdmin = Classmate & {
  /** True when a vote-code hash is stored (plaintext is never retained). */
  hasVoteCode: boolean;
};

export type IssuedVoteCode = {
  id: number;
  name: string;
  code: string;
  voteCode: string;
};

export type ElectedRow = {
  classmate_id: number;
  position_key: PositionKey;
  seat_rank: number;
  vote_count: number;
  name: string;
  code: string;
};

export type Tallies = {
  candidateId: number;
  name: string;
  code: string;
  votes: number;
}[];

export async function ensurePositionRows(): Promise<void> {
  for (const p of POSITIONS) {
    await sql(
      "insert into position_state (position_key, status) values ($1, 'locked') on conflict (position_key) do nothing",
      [p.key],
    );
  }
}

export async function listClassmates(): Promise<Classmate[]> {
  const rows = await sql<{
    id: number;
    name: string;
    code: string;
    preferences: unknown;
  }>("select id, name, code, preferences from classmates order by id asc");
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    code: r.code,
    preferences: parsePreferenceList(r.preferences),
  }));
}

export async function listClassmatesAdmin(): Promise<ClassmateAdmin[]> {
  const rows = await sql<{
    id: number;
    name: string;
    code: string;
    vote_code_hash: string | null;
    preferences: unknown;
  }>(
    "select id, name, code, vote_code_hash, preferences from classmates order by id asc",
  );
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    code: r.code,
    hasVoteCode: Boolean(r.vote_code_hash),
    preferences: parsePreferenceList(r.preferences),
  }));
}

export async function findClassmateByVoteCode(
  rawCode: string,
): Promise<Classmate | null> {
  const voteCode = normalizeVoteCode(rawCode);
  if (voteCode.length < 8) return null;
  const digest = hashVoteCode(voteCode);
  const rows = await sql<{
    id: number;
    name: string;
    code: string;
    preferences: unknown;
  }>(
    "select id, name, code, preferences from classmates where vote_code_hash = $1",
    [digest],
  );
  const r = rows[0];
  if (!r) return null;
  return {
    id: r.id,
    name: r.name,
    code: r.code,
    preferences: parsePreferenceList(r.preferences),
  };
}

export async function getClassmateById(
  id: number,
): Promise<Classmate | null> {
  const rows = await sql<{
    id: number;
    name: string;
    code: string;
    preferences: unknown;
  }>("select id, name, code, preferences from classmates where id = $1", [id]);
  const r = rows[0];
  if (!r) return null;
  return {
    id: r.id,
    name: r.name,
    code: r.code,
    preferences: parsePreferenceList(r.preferences),
  };
}

async function issueUniqueVoteCode(): Promise<{ plain: string; hash: string }> {
  for (let i = 0; i < 32; i++) {
    const plain = generateVoteCode();
    const hash = hashVoteCode(plain);
    const existing = await sql(
      "select id from classmates where vote_code_hash = $1",
      [hash],
    );
    if (existing.length === 0) return { plain, hash };
  }
  throw new Error("無法產生唯一投票碼");
}

export async function regenerateAllVoteCodes(): Promise<IssuedVoteCode[]> {
  const rows = await sql<{ id: number; name: string; code: string }>(
    "select id, name, code from classmates order by id",
  );
  const issued: IssuedVoteCode[] = [];
  for (const row of rows) {
    const { plain, hash } = await issueUniqueVoteCode();
    await sql("update classmates set vote_code_hash = $1 where id = $2", [
      hash,
      row.id,
    ]);
    issued.push({
      id: row.id,
      name: row.name,
      code: row.code,
      voteCode: plain,
    });
  }
  await sql("delete from voter_sessions");
  return issued;
}

export async function regenerateVoteCodeFor(
  classmateId: number,
): Promise<IssuedVoteCode> {
  const rows = await sql<{ id: number; name: string; code: string }>(
    "select id, name, code from classmates where id = $1",
    [classmateId],
  );
  const row = rows[0];
  if (!row) throw new Error("找不到同學");
  const { plain, hash } = await issueUniqueVoteCode();
  await sql("update classmates set vote_code_hash = $1 where id = $2", [
    hash,
    classmateId,
  ]);
  await sql("delete from voter_sessions where classmate_id = $1", [
    classmateId,
  ]);
  return {
    id: row.id,
    name: row.name,
    code: row.code,
    voteCode: plain,
  };
}

export async function getElected(): Promise<ElectedRow[]> {
  const rows = await sql<{
    classmate_id: number;
    position_key: string;
    seat_rank: number;
    vote_count: number;
    name: string;
    code: string;
  }>(
    `select e.classmate_id, e.position_key, e.seat_rank, e.vote_count, c.name, c.code
     from elected e
     join classmates c on c.id = e.classmate_id
     order by e.position_key, e.seat_rank`,
  );
  return rows.map((r) => ({
    ...r,
    position_key: r.position_key as PositionKey,
  }));
}

export async function electedIds(): Promise<Set<number>> {
  const rows = await sql<{ classmate_id: number }>(
    "select classmate_id from elected",
  );
  return new Set(rows.map((r) => r.classmate_id));
}

export async function getPositionStates(): Promise<
  Record<PositionKey, PositionStatus>
> {
  await ensurePositionRows();
  const rows = await sql<{ position_key: string; status: string }>(
    "select position_key, status from position_state",
  );
  const map = Object.fromEntries(
    POSITIONS.map((p) => [p.key, "locked" as PositionStatus]),
  ) as Record<PositionKey, PositionStatus>;
  for (const r of rows) {
    map[r.position_key as PositionKey] = r.status as PositionStatus;
  }
  return map;
}

export function nextUnusedPreference(
  preferences: PositionKey[],
  finalized: Set<PositionKey>,
): PositionKey | null {
  for (const pref of preferences) {
    if (!finalized.has(pref)) return pref;
  }
  return null;
}

export async function getNominees(
  positionKey: PositionKey,
): Promise<Classmate[]> {
  const states = await getPositionStates();
  const finalized = new Set(
    POSITIONS.filter((p) => states[p.key] === "finalized").map((p) => p.key),
  );
  const elected = await electedIds();
  const classmates = await listClassmates();
  return classmates.filter((c) => {
    if (elected.has(c.id)) return false;
    return nextUnusedPreference(c.preferences, finalized) === positionKey;
  });
}

export async function getOpenPosition(): Promise<PositionKey | null> {
  const states = await getPositionStates();
  for (const p of POSITIONS) {
    if (states[p.key] === "open" || states[p.key] === "closed") {
      return p.key;
    }
  }
  return null;
}

export async function canOpenPosition(
  positionKey: PositionKey,
): Promise<{ ok: boolean; reason?: string }> {
  const states = await getPositionStates();
  const idx = POSITIONS.findIndex((p) => p.key === positionKey);
  if (idx < 0) return { ok: false, reason: "未知職位" };
  if (states[positionKey] !== "locked") {
    return { ok: false, reason: "此職位已開啟或已結束" };
  }
  for (let i = 0; i < idx; i++) {
    if (states[POSITIONS[i].key] !== "finalized") {
      return {
        ok: false,
        reason: `請先完成並定案「${POSITIONS[i].label}」`,
      };
    }
  }
  for (const p of POSITIONS) {
    if (states[p.key] === "open" || states[p.key] === "closed") {
      return { ok: false, reason: "已有其他職位進行中" };
    }
  }
  return { ok: true };
}

export async function openPosition(positionKey: PositionKey): Promise<void> {
  const check = await canOpenPosition(positionKey);
  if (!check.ok) throw new Error(check.reason);
  await sql(
    "update position_state set status = 'open', opened_at = now(), closed_at = null, finalized_at = null where position_key = $1",
    [positionKey],
  );
}

export async function closePosition(positionKey: PositionKey): Promise<void> {
  const states = await getPositionStates();
  if (states[positionKey] !== "open") {
    throw new Error("僅可關閉投票中的職位");
  }
  await sql(
    "update position_state set status = 'closed', closed_at = now() where position_key = $1",
    [positionKey],
  );
}

export async function reopenPosition(positionKey: PositionKey): Promise<void> {
  const states = await getPositionStates();
  if (states[positionKey] !== "closed") {
    throw new Error("僅可重新開啟已關閉但未定案的職位");
  }
  await sql(
    "update position_state set status = 'open', closed_at = null where position_key = $1",
    [positionKey],
  );
}

export async function getTallies(positionKey: PositionKey): Promise<Tallies> {
  const nominees = await getNominees(positionKey);
  const counts = new Map<number, number>();
  for (const n of nominees) counts.set(n.id, 0);

  const votes = await sql<{ candidate_ids: unknown }>(
    "select candidate_ids from votes where position_key = $1",
    [positionKey],
  );
  for (const v of votes) {
    const ids = Array.isArray(v.candidate_ids)
      ? v.candidate_ids.map((x) => Number(x))
      : [];
    for (const id of ids) {
      if (counts.has(id)) counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  }

  return nominees
    .map((n) => ({
      candidateId: n.id,
      name: n.name,
      code: n.code,
      votes: counts.get(n.id) ?? 0,
    }))
    .sort((a, b) => {
      if (b.votes !== a.votes) return b.votes - a.votes;
      return a.code.localeCompare(b.code, "zh-Hant");
    });
}

export async function finalizePosition(
  positionKey: PositionKey,
  selectedIds?: number[],
): Promise<ElectedRow[]> {
  const states = await getPositionStates();
  if (states[positionKey] !== "closed" && states[positionKey] !== "open") {
    throw new Error("職位尚未開放投票");
  }
  const seats = POSITION_MAP[positionKey].seats;
  const tallies = await getTallies(positionKey);
  if (tallies.length === 0) {
    throw new Error("沒有候選人，無法定案");
  }

  let winners: number[];
  if (selectedIds && selectedIds.length > 0) {
    if (selectedIds.length !== seats) {
      throw new Error(`請選出剛好 ${seats} 位當選者`);
    }
    const allowed = new Set(tallies.map((t) => t.candidateId));
    for (const id of selectedIds) {
      if (!allowed.has(id)) throw new Error("選出的當選者不在候選人名單中");
    }
    winners = selectedIds;
  } else {
    winners = tallies.slice(0, seats).map((t) => t.candidateId);
  }

  if (winners.length < seats) {
    throw new Error(`候選人數不足 ${seats} 席`);
  }

  const voteMap = new Map(tallies.map((t) => [t.candidateId, t.votes]));
  await sql("delete from elected where position_key = $1", [positionKey]);
  let rank = 1;
  for (const id of winners) {
    await sql(
      "insert into elected (classmate_id, position_key, seat_rank, vote_count) values ($1, $2, $3, $4)",
      [id, positionKey, rank, voteMap.get(id) ?? 0],
    );
    rank += 1;
  }

  await sql(
    "update position_state set status = 'finalized', finalized_at = now(), closed_at = coalesce(closed_at, now()) where position_key = $1",
    [positionKey],
  );

  return (await getElected()).filter((e) => e.position_key === positionKey);
}

export async function castVote(
  classmateId: number,
  positionKey: PositionKey,
  candidateIds: number[],
): Promise<void> {
  const states = await getPositionStates();
  if (states[positionKey] !== "open") {
    throw new Error("目前此職位未開放投票");
  }
  const seats = POSITION_MAP[positionKey].seats;
  if (candidateIds.length === 0) {
    throw new Error("請至少選擇一位候選人");
  }
  if (candidateIds.length > seats) {
    throw new Error(`最多可投 ${seats} 票`);
  }
  if (new Set(candidateIds).size !== candidateIds.length) {
    throw new Error("不可重複選擇同一候選人");
  }

  const elected = await electedIds();
  if (elected.has(classmateId)) {
    throw new Error("您已當選其他職位，無需再投票");
  }

  const existing = await sql(
    "select id from votes where classmate_id = $1 and position_key = $2",
    [classmateId, positionKey],
  );
  if (existing.length > 0) {
    throw new Error("您已對此職位投過票");
  }

  const nominees = await getNominees(positionKey);
  const allowed = new Set(nominees.map((n) => n.id));
  for (const id of candidateIds) {
    if (!allowed.has(id)) throw new Error("所選候選人不在本輪名單中");
  }
  if (candidateIds.includes(classmateId)) {
    // self-vote allowed unless we want to ban - typically allowed in class elections
  }

  await sql(
    "insert into votes (classmate_id, position_key, candidate_ids) values ($1, $2, $3::jsonb)",
    [classmateId, positionKey, JSON.stringify(candidateIds)],
  );
}

export async function hasVoted(
  classmateId: number,
  positionKey: PositionKey,
): Promise<boolean> {
  const rows = await sql(
    "select id from votes where classmate_id = $1 and position_key = $2",
    [classmateId, positionKey],
  );
  return rows.length > 0;
}

export async function voteCountsByPosition(): Promise<
  Record<string, { cast: number; eligible: number }>
> {
  const classmates = await listClassmates();
  const elected = await electedIds();
  const states = await getPositionStates();
  const result: Record<string, { cast: number; eligible: number }> = {};

  for (const p of POSITIONS) {
    const castRows = await sql<{ count: string }>(
      "select count(*)::text as count from votes where position_key = $1",
      [p.key],
    );
    const cast = Number(castRows[0]?.count ?? 0);
    let eligible = 0;
    if (states[p.key] === "open" || states[p.key] === "closed") {
      eligible = classmates.filter((c) => !elected.has(c.id)).length;
    } else if (states[p.key] === "finalized") {
      eligible = cast; // historical
    }
    result[p.key] = { cast, eligible };
  }
  return result;
}

export async function replaceClassmates(
  entries: { name: string; code: string; preferences: PositionKey[] }[],
): Promise<IssuedVoteCode[]> {
  if (entries.length > 200) {
    throw new Error("一次最多匯入 200 位同學");
  }
  const states = await getPositionStates();
  const anyStarted = POSITIONS.some((p) => states[p.key] !== "locked");
  if (anyStarted) {
    throw new Error("選舉已開始，無法重設同學名單。請先重設選舉。");
  }
  await sql("delete from votes");
  await sql("delete from elected");
  await sql("delete from voter_sessions");
  await sql("delete from classmates");
  const issued: IssuedVoteCode[] = [];
  for (const e of entries) {
    const { plain, hash } = await issueUniqueVoteCode();
    const inserted = await sql<{ id: number }>(
      "insert into classmates (name, code, vote_code_hash, preferences) values ($1, $2, $3, $4::jsonb) returning id",
      [e.name, e.code, hash, JSON.stringify(e.preferences)],
    );
    issued.push({
      id: inserted[0]!.id,
      name: e.name,
      code: e.code,
      voteCode: plain,
    });
  }
  return issued;
}

export async function upsertClassmate(input: {
  id?: number;
  name: string;
  code: string;
  preferences: PositionKey[];
}): Promise<IssuedVoteCode | null> {
  const states = await getPositionStates();
  const anyStarted = POSITIONS.some((p) => states[p.key] !== "locked");
  if (anyStarted) {
    throw new Error("選舉進行中不可修改名單，請先重設選舉。");
  }
  if (input.id) {
    await sql(
      "update classmates set name = $1, code = $2, preferences = $3::jsonb where id = $4",
      [input.name, input.code, JSON.stringify(input.preferences), input.id],
    );
    return null;
  }
  const { plain, hash } = await issueUniqueVoteCode();
  const inserted = await sql<{ id: number }>(
    "insert into classmates (name, code, vote_code_hash, preferences) values ($1, $2, $3, $4::jsonb) returning id",
    [input.name, input.code, hash, JSON.stringify(input.preferences)],
  );
  return {
    id: inserted[0]!.id,
    name: input.name,
    code: input.code,
    voteCode: plain,
  };
}

export async function deleteClassmate(id: number): Promise<void> {
  const states = await getPositionStates();
  if (POSITIONS.some((p) => states[p.key] !== "locked")) {
    throw new Error("選舉進行中不可刪除同學");
  }
  await sql("delete from classmates where id = $1", [id]);
}

export async function resetElection(keepClassmates: boolean): Promise<void> {
  await sql("delete from votes");
  await sql("delete from elected");
  await sql(
    "update position_state set status = 'locked', opened_at = null, closed_at = null, finalized_at = null",
  );
  if (!keepClassmates) {
    await sql("delete from classmates");
  }
}

export async function getSnapshot() {
  await ensurePositionRows();
  const classmates = await listClassmates();
  const elected = await getElected();
  const states = await getPositionStates();
  const open = await getOpenPosition();
  const voteStats = await voteCountsByPosition();
  let nominees: Classmate[] = [];
  let tallies: Tallies = [];
  if (open) {
    nominees = await getNominees(open);
    tallies = await getTallies(open);
  }
  return {
    classmates,
    elected,
    states,
    openPosition: open,
    nominees,
    tallies,
    voteStats,
    positions: POSITIONS,
  };
}
