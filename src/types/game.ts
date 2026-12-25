import type { Timestamp } from 'firebase/firestore';

export type LanguageMode = 'mixed' | 'farsi' | 'english';

export type GamePhase =
  | 'LOBBY'
  | 'SPINNING'
  | 'PLAYING'
  | 'STOP_COUNTDOWN'
  | 'REVIEW'
  | 'SCOREBOARD'
  | 'PODIUM';

export interface CategoryDef {
  id: string;
  en: string;
  fa: string;
  icon: string;
}

export interface LetterEntry {
  id: string;
  display: string;
  farsi?: string;
  latin?: string;
  prefixes: string[];
  hintFa?: string;
  hintEn?: string;
}

export interface RoomSettings {
  languageMode: LanguageMode;
  categories: CategoryDef[];
  totalRounds: number;
  roundDurationSec: number;
  allowStopButton: boolean;
}

export interface ReviewVerdict {
  word: string;
  playerName: string;
  accepted: boolean;
  kind: 'objection' | 'same_word';
  timestamp: number;
}

export interface ReviewState {
  categoryIndex: number;
  /** overrides[categoryId][playerUid] = 'valid' | 'invalid' */
  overrides: Record<string, Record<string, 'valid' | 'invalid'>>;
  /** duplicateLinks[categoryId] = list of "uidA|uidB" pairs manually linked as same word */
  duplicateLinks: Record<string, string[]>;
  activeChallengeId: string | null;
  challengeEndsAt: number;
  lastVerdict: ReviewVerdict | null;
}

export interface RoomDoc {
  roomCode: string;
  hostUid: string;
  hostName: string;
  phase: GamePhase;
  settings: RoomSettings;
  roundIndex: number;
  usedLetters: string[];
  currentLetter: LetterEntry | null;
  roundStartedAt: number;
  roundServerStartedAt: Timestamp | null;
  roundEndsAt: number;
  stoppedByUid: string;
  stoppedByName: string;
  review: ReviewState;
  scores: Record<string, number>;
  roundScores: Record<string, number>;
  createdAt: number;
  updatedAt: number;
}

export interface PlayerDoc {
  ownerId: string;
  roomCode: string;
  name: string;
  avatarId: string;
  ready: boolean;
  stopPressedRound: number;
  stopPressedRoundStartedAt: Timestamp | null;
  joinedAt: number;
}

export interface AnswerSheetDoc {
  ownerId: string;
  roomCode: string;
  roundIndex: number;
  entries: Record<string, string>;
  submitted: boolean;
  updatedAt: number;
}

export interface ChallengeDoc {
  id: string;
  ownerId: string;
  raisedByName: string;
  roomCode: string;
  roundIndex: number;
  categoryId: string;
  targetUid: string;
  targetWord: string;
  kind: 'objection' | 'same_word';
  linkWithUid: string;
  status: 'open' | 'resolved';
  createdAt: number;
}

export interface VoteDoc {
  id: string;
  ownerId: string;
  roomCode: string;
  challengeId: string;
  decision: 'accept' | 'reject';
  createdAt: number;
}
