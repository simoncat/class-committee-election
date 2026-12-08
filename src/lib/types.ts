import type { PositionDef, PositionKey, PositionStatus } from "./positions";

export type ClientClassmate = {
  id: number;
  name: string;
  code: string;
  preferences: PositionKey[];
  /** Admin only: whether a vote-code hash is stored (plaintext never retained). */
  hasVoteCode?: boolean;
};

export type IssuedVoteCode = {
  id: number;
  name: string;
  code: string;
  voteCode: string;
};

export type ClientVoter = {
  id: number;
  name: string;
  code: string;
};

export type ClientElected = {
  classmate_id: number;
  position_key: PositionKey;
  seat_rank: number;
  vote_count: number;
  name: string;
  code: string;
};

export type ClientTally = {
  candidateId: number;
  name: string;
  code: string;
  votes: number | null;
};

export type AppState = {
  classmates: ClientClassmate[];
  elected: ClientElected[];
  states: Record<PositionKey, PositionStatus>;
  openPosition: PositionKey | null;
  nominees: ClientClassmate[];
  tallies: ClientTally[];
  voteStats: Record<string, { cast: number; eligible: number }>;
  positions: PositionDef[];
  isAdmin: boolean;
  myVote: { voted: boolean } | null;
  voter: ClientVoter | null;
  adminPinConfigured: boolean;
};
