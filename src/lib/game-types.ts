export type TimerSpeed = "fast" | "normal" | "relaxed";

export interface TimerPreset {
  id: TimerSpeed;
  label: string;
  drawSeconds: number;
  describeSeconds: number;
  tagline: string;
}

export const TIMER_PRESETS: Record<TimerSpeed, TimerPreset> = {
  fast: {
    id: "fast",
    label: "Fast",
    drawSeconds: 40,
    describeSeconds: 20,
    tagline: "Chaotic & speedy",
  },
  normal: {
    id: "normal",
    label: "Normal",
    drawSeconds: 60,
    describeSeconds: 30,
    tagline: "Classic party pace",
  },
  relaxed: {
    id: "relaxed",
    label: "Relaxed",
    drawSeconds: 90,
    describeSeconds: 45,
    tagline: "Cozy cocoa pace",
  },
};

export const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ";
export const ROOM_CODE_LENGTH = 4;
export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 16;

export type RoomStatus = "lobby" | "playing" | "reveal" | "summary";
export type TurnPhase = "draw" | "describe";

export interface PlayerInfo {
  id: string;
  name: string;
  avatarId: string;
  seatOrder: number;
  isHost: boolean;
  hasSubmitted?: boolean;
}

export interface ActiveAssignment {
  chainIndex: number;
  turnIndex: number;
  phase: TurnPhase;
  /** Original prompt or previous description when phase === "draw" */
  promptText?: string;
  /** Previous drawing data URL when phase === "describe" */
  drawingDataUrl?: string;
  /** Author of previous step (if any) */
  previousPlayerName?: string;
  /** Already submitted for this turn? */
  submitted: boolean;
}

export interface PolaroidSlide {
  /** Stable identifier: `${chainIndex}:${pairIndex}` */
  slideId: string;
  chainIndex: number;
  pairIndex: number;
  totalPairsInChain: number;
  chainStarterName: string;
  chainStarterAvatarId: string;
  /** Caption text (original prompt for pairIndex 0, or player description for pairIndex > 0) */
  caption: string;
  isOriginalPrompt: boolean;
  writerName: string;
  writerAvatarId: string | null;
  artistName: string;
  artistAvatarId: string;
  drawingDataUrl: string;
  heartCount: number;
  likedByMe: boolean;
}

export interface RoomSnapshot {
  code: string;
  status: RoomStatus;
  hostPlayerId: string;
  isLocked: boolean;
  timerSpeed: TimerSpeed;
  gameNumber: number;
  currentTurn: number;
  totalTurns: number;
  turnPhase: TurnPhase | null;
  turnEndsAt: string | null;
  serverNow: string;
  revealIndex: number;
  version: number;
  players: PlayerInfo[];
  submittedCount: number;
  myPlayerId: string | null;
  myAssignment: ActiveAssignment | null;
  slides: PolaroidSlide[];
  /** Timestamp of latest heart tap in room for triggering floating hearts */
  lastHeartEventAt: string | null;
  lastHeartSlideId: string | null;
}

export function getTotalTurnsForPlayerCount(playerCount: number): number {
  return playerCount % 2 === 1 ? playerCount : playerCount + 1;
}

export function getTurnPhase(turnIndex: number): TurnPhase {
  return turnIndex % 2 === 0 ? "draw" : "describe";
}

/**
 * Given player seat index `p`, turn `t`, and total players `n`,
 * returns the chain index that player `p` works on during turn `t`.
 * Chain `c` at turn `t` is assigned to player `(c + t) % n`.
 * Therefore player `p` works on chain `((p - t) % n + n) % n`.
 */
export function getChainIndexForPlayer(
  seatOrder: number,
  turnIndex: number,
  playerCount: number,
): number {
  return (((seatOrder - turnIndex) % playerCount) + playerCount) % playerCount;
}

export function sanitizeDisplayName(raw: string): string {
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 24);
}

export function normalizeRoomCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z]/g, "")
    .slice(0, ROOM_CODE_LENGTH);
}
