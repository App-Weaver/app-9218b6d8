import { getSql } from "@/lib/db";
import { FESTIVE_AVATARS } from "@/lib/avatars";
import { pickUnusedPrompts } from "@/lib/prompts";
import {
  getChainIndexForPlayer,
  getTotalTurnsForPlayerCount,
  getTurnPhase,
  MAX_PLAYERS,
  MIN_PLAYERS,
  normalizeRoomCode,
  ROOM_CODE_ALPHABET,
  ROOM_CODE_LENGTH,
  sanitizeDisplayName,
  TIMER_PRESETS,
  type ActiveAssignment,
  type PlayerInfo,
  type PolaroidSlide,
  type RoomSnapshot,
  type RoomStatus,
  type TimerSpeed,
} from "@/lib/game-types";

const GRACE_PERIOD_MS = 6000;

export const TIMEOUT_DRAWING_DATA_URL =
  "data:image/svg+xml;charset=utf-8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="500" height="500" viewBox="0 0 500 500">
      <rect width="500" height="500" fill="#FFFFFF"/>
      <circle cx="250" cy="215" r="56" fill="#FEF3C7" stroke="#EAB308" stroke-width="6"/>
      <line x1="250" y1="215" x2="250" y2="180" stroke="#B91C1C" stroke-width="6" stroke-linecap="round"/>
      <line x1="250" y1="215" x2="278" y2="225" stroke="#0D3B2E" stroke-width="6" stroke-linecap="round"/>
      <text x="250" y="325" text-anchor="middle" font-family="sans-serif" font-size="26" font-weight="700" fill="#64748B">Time ran out!</text>
    </svg>`,
  );

export const TIMEOUT_DESCRIPTION = "A festive holiday mystery!";

const VALID_AVATAR_IDS = new Set(FESTIVE_AVATARS.map((a) => a.id));

function isValidAvatarId(id: string): boolean {
  return VALID_AVATAR_IDS.has(id);
}

function generateRoomCode(): string {
  let code = "";
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
    const idx = Math.floor(Math.random() * ROOM_CODE_ALPHABET.length);
    code += ROOM_CODE_ALPHABET[idx];
  }
  return code;
}

function getTurnDurationMs(speed: TimerSpeed, turnIndex: number): number {
  const preset = TIMER_PRESETS[speed] ?? TIMER_PRESETS.normal;
  const seconds = getTurnPhase(turnIndex) === "draw" ? preset.drawSeconds : preset.describeSeconds;
  return seconds * 1000;
}

export class GameError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

/* ============================================================================
 * In-memory fallback (used ONLY when DATABASE_URL is unset in local dev)
 * ========================================================================== */

interface MemRoom {
  code: string;
  hostPlayerId: string;
  status: RoomStatus;
  isLocked: boolean;
  timerSpeed: TimerSpeed;
  gameNumber: number;
  currentTurn: number;
  totalTurns: number;
  turnEndsAt: string | null;
  revealIndex: number;
  usedPrompts: string[];
  version: number;
  lastHeartEventAt: string | null;
  lastHeartSlideId: string | null;
}

interface MemPlayer {
  id: string;
  roomCode: string;
  userId: string | null;
  name: string;
  avatarId: string;
  seatOrder: number;
}

interface MemChain {
  roomCode: string;
  gameNumber: number;
  chainIndex: number;
  starterPlayerId: string;
  originalPrompt: string;
}

interface MemEntry {
  roomCode: string;
  gameNumber: number;
  chainIndex: number;
  turnIndex: number;
  entryType: "draw" | "describe";
  playerId: string;
  content: string;
  isAutoSubmitted: boolean;
}

interface MemHeart {
  roomCode: string;
  gameNumber: number;
  slideId: string;
  playerId: string;
}

interface MemStore {
  profiles: Map<string, string>;
  rooms: Map<string, MemRoom>;
  players: Map<string, MemPlayer[]>;
  chains: Map<string, MemChain[]>;
  entries: Map<string, MemEntry[]>;
  hearts: Map<string, MemHeart[]>;
}

const globalForMem = globalThis as unknown as { __tinselSketchMemStore?: MemStore };

function getMemStore(): MemStore {
  if (!globalForMem.__tinselSketchMemStore) {
    globalForMem.__tinselSketchMemStore = {
      profiles: new Map(),
      rooms: new Map(),
      players: new Map(),
      chains: new Map(),
      entries: new Map(),
      hearts: new Map(),
    };
  }
  return globalForMem.__tinselSketchMemStore;
}

/* ============================================================================
 * Neon Postgres Schema Auto-Migration
 * ========================================================================== */

let schemaPromise: Promise<void> | null = null;

async function ensureSchema(): Promise<void> {
  const sql = getSql();
  if (!sql) return;
  if (!schemaPromise) {
    schemaPromise = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS ts_player_profiles (
          user_id TEXT PRIMARY KEY,
          display_name TEXT NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS ts_rooms (
          code TEXT PRIMARY KEY,
          host_player_id TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'lobby',
          is_locked BOOLEAN NOT NULL DEFAULT FALSE,
          timer_speed TEXT NOT NULL DEFAULT 'normal',
          game_number INTEGER NOT NULL DEFAULT 0,
          current_turn INTEGER NOT NULL DEFAULT 0,
          total_turns INTEGER NOT NULL DEFAULT 0,
          turn_ends_at TIMESTAMPTZ,
          reveal_index INTEGER NOT NULL DEFAULT 0,
          used_prompts JSONB NOT NULL DEFAULT '[]'::jsonb,
          version INTEGER NOT NULL DEFAULT 1,
          last_heart_event_at TIMESTAMPTZ,
          last_heart_slide_id TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS ts_players (
          id TEXT NOT NULL,
          room_code TEXT NOT NULL REFERENCES ts_rooms(code) ON DELETE CASCADE,
          user_id TEXT,
          name TEXT NOT NULL,
          avatar_id TEXT NOT NULL,
          seat_order INTEGER NOT NULL,
          joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          PRIMARY KEY (room_code, id),
          UNIQUE (room_code, avatar_id)
        )
      `;
      await sql`
        DO $$
        DECLARE
          pk_name TEXT;
        BEGIN
          SELECT conname INTO pk_name
          FROM pg_constraint
          WHERE conrelid = 'ts_players'::regclass
            AND contype = 'p'
            AND pg_get_constraintdef(oid) = 'PRIMARY KEY (id)'
          LIMIT 1;
          IF pk_name IS NOT NULL THEN
            EXECUTE format('ALTER TABLE ts_players DROP CONSTRAINT IF EXISTS %I', pk_name);
            IF NOT EXISTS (
              SELECT 1 FROM pg_constraint
              WHERE conrelid = 'ts_players'::regclass AND contype = 'p'
            ) THEN
              ALTER TABLE ts_players ADD PRIMARY KEY (room_code, id);
            END IF;
          END IF;
        EXCEPTION
          WHEN duplicate_table OR invalid_table_definition OR undefined_object THEN
            NULL;
        END $$;
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS ts_chains (
          id TEXT PRIMARY KEY,
          room_code TEXT NOT NULL REFERENCES ts_rooms(code) ON DELETE CASCADE,
          game_number INTEGER NOT NULL,
          chain_index INTEGER NOT NULL,
          starter_player_id TEXT NOT NULL,
          original_prompt TEXT NOT NULL,
          UNIQUE (room_code, game_number, chain_index)
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS ts_entries (
          id TEXT PRIMARY KEY,
          room_code TEXT NOT NULL REFERENCES ts_rooms(code) ON DELETE CASCADE,
          game_number INTEGER NOT NULL,
          chain_index INTEGER NOT NULL,
          turn_index INTEGER NOT NULL,
          entry_type TEXT NOT NULL,
          player_id TEXT NOT NULL,
          content TEXT NOT NULL,
          is_auto_submitted BOOLEAN NOT NULL DEFAULT FALSE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          UNIQUE (room_code, game_number, chain_index, turn_index)
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS ts_hearts (
          room_code TEXT NOT NULL REFERENCES ts_rooms(code) ON DELETE CASCADE,
          game_number INTEGER NOT NULL,
          slide_id TEXT NOT NULL,
          player_id TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          PRIMARY KEY (room_code, game_number, slide_id, player_id)
        )
      `;
      await sql`
        CREATE INDEX IF NOT EXISTS idx_ts_players_room ON ts_players(room_code, seat_order)
      `;
      await sql`
        CREATE INDEX IF NOT EXISTS idx_ts_entries_room_game ON ts_entries(room_code, game_number, turn_index)
      `;
    })().catch((err) => {
      schemaPromise = null;
      throw err;
    });
  }
  await schemaPromise;
}

/* ============================================================================
 * Shared Snapshot Builder
 * ========================================================================== */

function buildPolaroidSlides(
  players: MemPlayer[],
  chains: MemChain[],
  entries: MemEntry[],
  hearts: MemHeart[],
  myPlayerId: string | null,
  totalTurns: number,
): PolaroidSlide[] {
  const playerMap = new Map(players.map((p) => [p.id, p]));
  const entryMap = new Map<string, MemEntry>();
  for (const e of entries) {
    entryMap.set(`${e.chainIndex}:${e.turnIndex}`, e);
  }

  const heartCountMap = new Map<string, number>();
  const myLikedSlides = new Set<string>();
  for (const h of hearts) {
    heartCountMap.set(h.slideId, (heartCountMap.get(h.slideId) ?? 0) + 1);
    if (myPlayerId && h.playerId === myPlayerId) {
      myLikedSlides.add(h.slideId);
    }
  }

  const slides: PolaroidSlide[] = [];
  const sortedChains = [...chains].sort((a, b) => a.chainIndex - b.chainIndex);
  const pairsPerChain = Math.ceil(totalTurns / 2);

  for (const chain of sortedChains) {
    const starter = playerMap.get(chain.starterPlayerId);
    for (let pairIdx = 0; pairIdx < pairsPerChain; pairIdx++) {
      const drawTurn = pairIdx * 2;
      const drawEntry = entryMap.get(`${chain.chainIndex}:${drawTurn}`);
      if (!drawEntry) continue;

      const artist = playerMap.get(drawEntry.playerId);
      const slideId = `${chain.chainIndex}:${pairIdx}`;

      let caption = chain.originalPrompt;
      let isOriginalPrompt = true;
      let writerName = "North Pole Prompt";
      let writerAvatarId: string | null = null;

      if (pairIdx > 0) {
        const descTurn = drawTurn - 1;
        const descEntry = entryMap.get(`${chain.chainIndex}:${descTurn}`);
        caption = descEntry?.content || TIMEOUT_DESCRIPTION;
        isOriginalPrompt = false;
        const writer = descEntry ? playerMap.get(descEntry.playerId) : undefined;
        writerName = writer?.name ?? "Mystery Elf";
        writerAvatarId = writer?.avatarId ?? null;
      }

      slides.push({
        slideId,
        chainIndex: chain.chainIndex,
        pairIndex: pairIdx,
        totalPairsInChain: pairsPerChain,
        chainStarterName: starter?.name ?? "Player",
        chainStarterAvatarId: starter?.avatarId ?? FESTIVE_AVATARS[0].id,
        caption,
        isOriginalPrompt,
        writerName,
        writerAvatarId,
        artistName: artist?.name ?? "Mystery Artist",
        artistAvatarId: artist?.avatarId ?? FESTIVE_AVATARS[0].id,
        drawingDataUrl: drawEntry.content,
        heartCount: heartCountMap.get(slideId) ?? 0,
        likedByMe: myLikedSlides.has(slideId),
      });
    }
  }

  return slides;
}

function buildSnapshot(
  room: MemRoom,
  players: MemPlayer[],
  chains: MemChain[],
  entries: MemEntry[],
  hearts: MemHeart[],
  myPlayerId: string | null,
): RoomSnapshot {
  const sortedPlayers = [...players].sort((a, b) => a.seatOrder - b.seatOrder);
  const currentTurnEntries = entries.filter((e) => e.turnIndex === room.currentTurn);
  const submittedPlayerIds = new Set(currentTurnEntries.map((e) => e.playerId));

  const playerInfos: PlayerInfo[] = sortedPlayers.map((p) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    seatOrder: p.seatOrder,
    isHost: p.id === room.hostPlayerId,
    hasSubmitted: room.status === "playing" ? submittedPlayerIds.has(p.id) : undefined,
  }));

  let myAssignment: ActiveAssignment | null = null;
  if (room.status === "playing" && myPlayerId) {
    const me = sortedPlayers.find((p) => p.id === myPlayerId);
    if (me && sortedPlayers.length > 0) {
      const chainIndex = getChainIndexForPlayer(me.seatOrder, room.currentTurn, sortedPlayers.length);
      const phase = getTurnPhase(room.currentTurn);
      const alreadySubmitted = submittedPlayerIds.has(me.id);

      let promptText: string | undefined;
      let drawingDataUrl: string | undefined;
      let previousPlayerName: string | undefined;

      if (phase === "draw") {
        if (room.currentTurn === 0) {
          const chain = chains.find((c) => c.chainIndex === chainIndex);
          promptText = chain?.originalPrompt ?? "A cheerful snowman";
        } else {
          const prev = entries.find(
            (e) => e.chainIndex === chainIndex && e.turnIndex === room.currentTurn - 1,
          );
          promptText = prev?.content ?? TIMEOUT_DESCRIPTION;
          const prevPlayer = prev ? sortedPlayers.find((p) => p.id === prev.playerId) : undefined;
          previousPlayerName = prevPlayer?.name;
        }
      } else {
        const prev = entries.find(
          (e) => e.chainIndex === chainIndex && e.turnIndex === room.currentTurn - 1,
        );
        drawingDataUrl = prev?.content ?? TIMEOUT_DRAWING_DATA_URL;
        const prevPlayer = prev ? sortedPlayers.find((p) => p.id === prev.playerId) : undefined;
        previousPlayerName = prevPlayer?.name;
      }

      myAssignment = {
        chainIndex,
        turnIndex: room.currentTurn,
        phase,
        promptText,
        drawingDataUrl,
        previousPlayerName,
        submitted: alreadySubmitted,
      };
    }
  }

  const slides =
    room.status === "reveal" || room.status === "summary"
      ? buildPolaroidSlides(sortedPlayers, chains, entries, hearts, myPlayerId, room.totalTurns)
      : [];

  return {
    code: room.code,
    status: room.status,
    hostPlayerId: room.hostPlayerId,
    isLocked: room.isLocked,
    timerSpeed: room.timerSpeed,
    gameNumber: room.gameNumber,
    currentTurn: room.currentTurn,
    totalTurns: room.totalTurns,
    turnPhase: room.status === "playing" ? getTurnPhase(room.currentTurn) : null,
    turnEndsAt: room.turnEndsAt,
    serverNow: new Date().toISOString(),
    revealIndex: room.revealIndex,
    version: room.version,
    players: playerInfos,
    submittedCount: submittedPlayerIds.size,
    myPlayerId: sortedPlayers.some((p) => p.id === myPlayerId) ? myPlayerId : null,
    myAssignment,
    slides,
    lastHeartEventAt: room.lastHeartEventAt,
    lastHeartSlideId: room.lastHeartSlideId,
  };
}

/* ============================================================================
 * Player Display Name Profiles (for signed-in users)
 * ========================================================================== */

export async function getPlayerProfileName(userIds: string[]): Promise<string | null> {
  if (userIds.length === 0) return null;
  const sql = getSql();
  if (!sql) {
    const store = getMemStore();
    for (const id of userIds) {
      const name = store.profiles.get(id);
      if (name) return name;
    }
    return null;
  }

  await ensureSchema();
  const rows = await sql`
    SELECT display_name
    FROM ts_player_profiles
    WHERE user_id = ANY(${userIds})
    ORDER BY updated_at DESC
    LIMIT 1
  `;
  const row = rows[0];
  return row && typeof row.display_name === "string" ? row.display_name : null;
}

export async function setPlayerProfileName(userId: string, rawName: string): Promise<string> {
  const clean = sanitizeDisplayName(rawName);
  if (!clean) {
    throw new GameError("Display name must be 1 to 24 characters.", 400);
  }
  const sql = getSql();
  if (!sql) {
    getMemStore().profiles.set(userId, clean);
    return clean;
  }

  await ensureSchema();
  await sql`
    INSERT INTO ts_player_profiles (user_id, display_name, updated_at)
    VALUES (${userId}, ${clean}, NOW())
    ON CONFLICT (user_id)
    DO UPDATE SET display_name = EXCLUDED.display_name, updated_at = NOW()
  `;
  return clean;
}

/* ============================================================================
 * Data Loading & Advancing Helpers
 * ========================================================================== */

async function loadRoomData(code: string): Promise<{
  room: MemRoom;
  players: MemPlayer[];
  chains: MemChain[];
  entries: MemEntry[];
  hearts: MemHeart[];
} | null> {
  const normalized = normalizeRoomCode(code);
  const sql = getSql();
  if (!sql) {
    const store = getMemStore();
    const room = store.rooms.get(normalized);
    if (!room) return null;
    const players = store.players.get(normalized) ?? [];
    const gameKey = `${normalized}:${room.gameNumber}`;
    return {
      room,
      players,
      chains: store.chains.get(gameKey) ?? [],
      entries: store.entries.get(gameKey) ?? [],
      hearts: store.hearts.get(gameKey) ?? [],
    };
  }

  await ensureSchema();
  const roomRows = await sql`
    SELECT
      code,
      host_player_id,
      status,
      is_locked,
      timer_speed,
      game_number,
      current_turn,
      total_turns,
      turn_ends_at,
      reveal_index,
      used_prompts,
      version,
      last_heart_event_at,
      last_heart_slide_id
    FROM ts_rooms
    WHERE code = ${normalized}
    LIMIT 1
  `;
  const r = roomRows[0];
  if (!r) return null;

  const room: MemRoom = {
    code: String(r.code),
    hostPlayerId: String(r.host_player_id),
    status: String(r.status) as RoomStatus,
    isLocked: Boolean(r.is_locked),
    timerSpeed: (String(r.timer_speed) as TimerSpeed) || "normal",
    gameNumber: Number(r.game_number),
    currentTurn: Number(r.current_turn),
    totalTurns: Number(r.total_turns),
    turnEndsAt: r.turn_ends_at ? new Date(String(r.turn_ends_at)).toISOString() : null,
    revealIndex: Number(r.reveal_index),
    usedPrompts: Array.isArray(r.used_prompts) ? (r.used_prompts as string[]) : [],
    version: Number(r.version),
    lastHeartEventAt: r.last_heart_event_at
      ? new Date(String(r.last_heart_event_at)).toISOString()
      : null,
    lastHeartSlideId: r.last_heart_slide_id ? String(r.last_heart_slide_id) : null,
  };

  const playerRows = await sql`
    SELECT id, room_code, user_id, name, avatar_id, seat_order
    FROM ts_players
    WHERE room_code = ${normalized}
    ORDER BY seat_order ASC
  `;
  const players: MemPlayer[] = playerRows.map((p) => ({
    id: String(p.id),
    roomCode: String(p.room_code),
    userId: p.user_id ? String(p.user_id) : null,
    name: String(p.name),
    avatarId: String(p.avatar_id),
    seatOrder: Number(p.seat_order),
  }));

  let chains: MemChain[] = [];
  let entries: MemEntry[] = [];
  let hearts: MemHeart[] = [];

  if (room.gameNumber > 0 && room.status !== "lobby") {
    const [chainRows, entryRows, heartRows] = await Promise.all([
      sql`
        SELECT room_code, game_number, chain_index, starter_player_id, original_prompt
        FROM ts_chains
        WHERE room_code = ${normalized} AND game_number = ${room.gameNumber}
        ORDER BY chain_index ASC
      `,
      sql`
        SELECT room_code, game_number, chain_index, turn_index, entry_type, player_id, content, is_auto_submitted
        FROM ts_entries
        WHERE room_code = ${normalized} AND game_number = ${room.gameNumber}
      `,
      room.status === "reveal" || room.status === "summary"
        ? sql`
            SELECT room_code, game_number, slide_id, player_id
            FROM ts_hearts
            WHERE room_code = ${normalized} AND game_number = ${room.gameNumber}
          `
        : Promise.resolve([]),
    ]);

    chains = chainRows.map((c) => ({
      roomCode: String(c.room_code),
      gameNumber: Number(c.game_number),
      chainIndex: Number(c.chain_index),
      starterPlayerId: String(c.starter_player_id),
      originalPrompt: String(c.original_prompt),
    }));

    entries = entryRows.map((e) => ({
      roomCode: String(e.room_code),
      gameNumber: Number(e.game_number),
      chainIndex: Number(e.chain_index),
      turnIndex: Number(e.turn_index),
      entryType: String(e.entry_type) as "draw" | "describe",
      playerId: String(e.player_id),
      content: String(e.content),
      isAutoSubmitted: Boolean(e.is_auto_submitted),
    }));

    hearts = heartRows.map((h) => ({
      roomCode: String(h.room_code),
      gameNumber: Number(h.game_number),
      slideId: String(h.slide_id),
      playerId: String(h.player_id),
    }));
  }

  return { room, players, chains, entries, hearts };
}

async function advanceTurnOrReveal(code: string, fillMissing: boolean): Promise<void> {
  const data = await loadRoomData(code);
  if (!data || data.room.status !== "playing") return;

  const { room, players, entries } = data;
  const n = players.length;
  if (n === 0) return;

  const phase = getTurnPhase(room.currentTurn);
  const currentEntries = entries.filter((e) => e.turnIndex === room.currentTurn);
  const submittedIds = new Set(currentEntries.map((e) => e.playerId));

  const sql = getSql();

  if (fillMissing && submittedIds.size < n) {
    const fallbackContent = phase === "draw" ? TIMEOUT_DRAWING_DATA_URL : TIMEOUT_DESCRIPTION;
    for (const p of players) {
      if (submittedIds.has(p.id)) continue;
      const chainIndex = getChainIndexForPlayer(p.seatOrder, room.currentTurn, n);
      if (!sql) {
        const store = getMemStore();
        const gameKey = `${room.code}:${room.gameNumber}`;
        const list = store.entries.get(gameKey) ?? [];
        list.push({
          roomCode: room.code,
          gameNumber: room.gameNumber,
          chainIndex,
          turnIndex: room.currentTurn,
          entryType: phase,
          playerId: p.id,
          content: fallbackContent,
          isAutoSubmitted: true,
        });
        store.entries.set(gameKey, list);
      } else {
        const entryId = `${room.code}:${room.gameNumber}:${chainIndex}:${room.currentTurn}`;
        await sql`
          INSERT INTO ts_entries (
            id, room_code, game_number, chain_index, turn_index, entry_type, player_id, content, is_auto_submitted
          )
          VALUES (
            ${entryId}, ${room.code}, ${room.gameNumber}, ${chainIndex}, ${room.currentTurn}, ${phase}, ${p.id}, ${fallbackContent}, TRUE
          )
          ON CONFLICT (room_code, game_number, chain_index, turn_index) DO NOTHING
        `;
      }
      submittedIds.add(p.id);
    }
  }

  if (submittedIds.size < n) return;

  const nextTurn = room.currentTurn + 1;
  if (nextTurn >= room.totalTurns) {
    if (!sql) {
      room.status = "reveal";
      room.revealIndex = 0;
      room.turnEndsAt = null;
      room.version += 1;
    } else {
      await sql`
        UPDATE ts_rooms
        SET status = 'reveal',
            reveal_index = 0,
            turn_ends_at = NULL,
            version = version + 1,
            updated_at = NOW()
        WHERE code = ${room.code} AND status = 'playing' AND current_turn = ${room.currentTurn}
      `;
    }
  } else {
    const nextEndsAt = new Date(Date.now() + getTurnDurationMs(room.timerSpeed, nextTurn)).toISOString();
    if (!sql) {
      room.currentTurn = nextTurn;
      room.turnEndsAt = nextEndsAt;
      room.version += 1;
    } else {
      await sql`
        UPDATE ts_rooms
        SET current_turn = ${nextTurn},
            turn_ends_at = ${nextEndsAt},
            version = version + 1,
            updated_at = NOW()
        WHERE code = ${room.code} AND status = 'playing' AND current_turn = ${room.currentTurn}
      `;
    }
  }
}

/* ============================================================================
 * Public Game Actions
 * ========================================================================== */

export async function getRoomSnapshot(code: string, playerId: string | null): Promise<RoomSnapshot> {
  const normalized = normalizeRoomCode(code);
  let data = await loadRoomData(normalized);
  if (!data) {
    throw new GameError("Room not found. Double-check the 4-letter code!", 404);
  }

  // If the current turn timer expired past the grace period, auto-advance so nobody blocks the room
  if (
    data.room.status === "playing" &&
    data.room.turnEndsAt &&
    Date.now() > new Date(data.room.turnEndsAt).getTime() + GRACE_PERIOD_MS
  ) {
    await advanceTurnOrReveal(normalized, true);
    data = (await loadRoomData(normalized)) ?? data;
  }

  return buildSnapshot(data.room, data.players, data.chains, data.entries, data.hearts, playerId);
}

export async function createRoom(params: {
  playerId: string;
  userId?: string | null;
  name: string;
  avatarId: string;
}): Promise<RoomSnapshot> {
  const cleanName = sanitizeDisplayName(params.name);
  if (!cleanName) throw new GameError("Please enter a display name.", 400);
  if (!isValidAvatarId(params.avatarId)) throw new GameError("Please pick a festive avatar.", 400);

  const sql = getSql();
  let code = "";

  if (!sql) {
    const store = getMemStore();
    for (let i = 0; i < 20; i++) {
      const candidate = generateRoomCode();
      if (!store.rooms.has(candidate)) {
        code = candidate;
        break;
      }
    }
    if (!code) throw new GameError("Could not generate room code. Try again.", 500);

    const room: MemRoom = {
      code,
      hostPlayerId: params.playerId,
      status: "lobby",
      isLocked: false,
      timerSpeed: "normal",
      gameNumber: 0,
      currentTurn: 0,
      totalTurns: 0,
      turnEndsAt: null,
      revealIndex: 0,
      usedPrompts: [],
      version: 1,
      lastHeartEventAt: null,
      lastHeartSlideId: null,
    };
    const hostPlayer: MemPlayer = {
      id: params.playerId,
      roomCode: code,
      userId: params.userId ?? null,
      name: cleanName,
      avatarId: params.avatarId,
      seatOrder: 0,
    };
    store.rooms.set(code, room);
    store.players.set(code, [hostPlayer]);
    return buildSnapshot(room, [hostPlayer], [], [], [], params.playerId);
  }

  await ensureSchema();
  for (let i = 0; i < 20; i++) {
    const candidate = generateRoomCode();
    const existing = await sql`SELECT code FROM ts_rooms WHERE code = ${candidate} LIMIT 1`;
    if (existing.length === 0) {
      code = candidate;
      break;
    }
  }
  if (!code) throw new GameError("Could not generate room code. Try again.", 500);

  await sql`
    INSERT INTO ts_rooms (code, host_player_id, status, is_locked, timer_speed)
    VALUES (${code}, ${params.playerId}, 'lobby', FALSE, 'normal')
  `;
  await sql`
    INSERT INTO ts_players (id, room_code, user_id, name, avatar_id, seat_order)
    VALUES (${params.playerId}, ${code}, ${params.userId ?? null}, ${cleanName}, ${params.avatarId}, 0)
    ON CONFLICT (room_code, id)
    DO UPDATE SET name = EXCLUDED.name, avatar_id = EXCLUDED.avatar_id
  `;

  return getRoomSnapshot(code, params.playerId);
}

export async function joinRoom(params: {
  code: string;
  playerId: string;
  userId?: string | null;
  name: string;
  avatarId: string;
}): Promise<RoomSnapshot> {
  const normalized = normalizeRoomCode(params.code);
  const cleanName = sanitizeDisplayName(params.name);
  if (!cleanName) throw new GameError("Please enter a display name.", 400);
  if (!isValidAvatarId(params.avatarId)) throw new GameError("Please pick a festive avatar.", 400);

  const data = await loadRoomData(normalized);
  if (!data) throw new GameError("Room not found. Double-check the 4-letter code!", 404);

  const { room, players } = data;
  const existingMe = players.find((p) => p.id === params.playerId);

  if (existingMe) {
    // Player is already in the room: allow updating name/avatar if in lobby
    if (room.status === "lobby") {
      const takenByOther = players.some(
        (p) => p.avatarId === params.avatarId && p.id !== params.playerId,
      );
      if (takenByOther) {
        throw new GameError("That avatar was just claimed! Pick another.", 409);
      }
      const sql = getSql();
      if (!sql) {
        existingMe.name = cleanName;
        existingMe.avatarId = params.avatarId;
        room.version += 1;
      } else {
        await sql`
          UPDATE ts_players
          SET name = ${cleanName}, avatar_id = ${params.avatarId}
          WHERE id = ${params.playerId} AND room_code = ${normalized}
        `;
        await sql`
          UPDATE ts_rooms SET version = version + 1, updated_at = NOW() WHERE code = ${normalized}
        `;
      }
    }
    return getRoomSnapshot(normalized, params.playerId);
  }

  if (room.status !== "lobby") {
    throw new GameError("This party has already started! Wait for the next round.", 409);
  }
  if (room.isLocked) {
    throw new GameError("The host has locked this room.", 403);
  }
  if (players.length >= MAX_PLAYERS) {
    throw new GameError(`This room is full (max ${MAX_PLAYERS} players).`, 409);
  }
  if (players.some((p) => p.avatarId === params.avatarId)) {
    throw new GameError("That avatar is already taken! Pick a different character.", 409);
  }

  const nextSeat = players.reduce((max, p) => Math.max(max, p.seatOrder), -1) + 1;
  const sql = getSql();
  if (!sql) {
    players.push({
      id: params.playerId,
      roomCode: normalized,
      userId: params.userId ?? null,
      name: cleanName,
      avatarId: params.avatarId,
      seatOrder: nextSeat,
    });
    room.version += 1;
  } else {
    try {
      await sql`
        INSERT INTO ts_players (id, room_code, user_id, name, avatar_id, seat_order)
        VALUES (${params.playerId}, ${normalized}, ${params.userId ?? null}, ${cleanName}, ${params.avatarId}, ${nextSeat})
        ON CONFLICT (room_code, id)
        DO UPDATE SET name = EXCLUDED.name, avatar_id = EXCLUDED.avatar_id
      `;
    } catch (err) {
      const pgCode =
        err && typeof err === "object" && "code" in err ? String(err.code) : "";
      if (pgCode === "23505") {
        throw new GameError("That avatar was just claimed! Pick a different character.", 409);
      }
      throw err;
    }
    await sql`
      UPDATE ts_rooms SET version = version + 1, updated_at = NOW() WHERE code = ${normalized}
    `;
  }

  return getRoomSnapshot(normalized, params.playerId);
}

export async function updateRoomSettings(params: {
  code: string;
  hostPlayerId: string;
  timerSpeed?: TimerSpeed;
  isLocked?: boolean;
}): Promise<RoomSnapshot> {
  const normalized = normalizeRoomCode(params.code);
  const data = await loadRoomData(normalized);
  if (!data) throw new GameError("Room not found.", 404);
  if (data.room.hostPlayerId !== params.hostPlayerId) {
    throw new GameError("Only the host can change room settings.", 403);
  }

  const nextSpeed: TimerSpeed =
    params.timerSpeed && params.timerSpeed in TIMER_PRESETS
      ? params.timerSpeed
      : data.room.timerSpeed;
  const nextLocked =
    typeof params.isLocked === "boolean" ? params.isLocked : data.room.isLocked;

  const sql = getSql();
  if (!sql) {
    data.room.timerSpeed = nextSpeed;
    data.room.isLocked = nextLocked;
    data.room.version += 1;
  } else {
    await sql`
      UPDATE ts_rooms
      SET timer_speed = ${nextSpeed},
          is_locked = ${nextLocked},
          version = version + 1,
          updated_at = NOW()
      WHERE code = ${normalized}
    `;
  }

  return getRoomSnapshot(normalized, params.hostPlayerId);
}

export async function kickPlayerFromLobby(params: {
  code: string;
  hostPlayerId: string;
  targetPlayerId: string;
}): Promise<RoomSnapshot> {
  const normalized = normalizeRoomCode(params.code);
  const data = await loadRoomData(normalized);
  if (!data) throw new GameError("Room not found.", 404);
  if (data.room.hostPlayerId !== params.hostPlayerId) {
    throw new GameError("Only the host can remove players.", 403);
  }
  if (data.room.status !== "lobby") {
    throw new GameError("Players can only be removed in the lobby.", 400);
  }
  if (params.targetPlayerId === params.hostPlayerId) {
    throw new GameError("Host cannot remove themselves.", 400);
  }

  const sql = getSql();
  if (!sql) {
    const store = getMemStore();
    const list = (store.players.get(normalized) ?? []).filter(
      (p) => p.id !== params.targetPlayerId,
    );
    store.players.set(normalized, list);
    data.room.version += 1;
  } else {
    await sql`
      DELETE FROM ts_players WHERE room_code = ${normalized} AND id = ${params.targetPlayerId}
    `;
    await sql`
      UPDATE ts_rooms SET version = version + 1, updated_at = NOW() WHERE code = ${normalized}
    `;
  }

  return getRoomSnapshot(normalized, params.hostPlayerId);
}

export async function startGame(params: {
  code: string;
  hostPlayerId: string;
}): Promise<RoomSnapshot> {
  const normalized = normalizeRoomCode(params.code);
  const data = await loadRoomData(normalized);
  if (!data) throw new GameError("Room not found.", 404);
  if (data.room.hostPlayerId !== params.hostPlayerId) {
    throw new GameError("Only the host can start the game.", 403);
  }
  if (data.room.status !== "lobby") {
    throw new GameError("Game is already in progress.", 409);
  }
  if (data.players.length < MIN_PLAYERS) {
    throw new GameError(`Need at least ${MIN_PLAYERS} players to start!`, 400);
  }

  const orderedPlayers = [...data.players].sort((a, b) => a.seatOrder - b.seatOrder);
  const n = orderedPlayers.length;
  const totalTurns = getTotalTurnsForPlayerCount(n);
  const nextGameNumber = data.room.gameNumber + 1;
  const { picked, updatedUsed } = pickUnusedPrompts(n, data.room.usedPrompts);
  const firstTurnEndsAt = new Date(
    Date.now() + getTurnDurationMs(data.room.timerSpeed, 0),
  ).toISOString();

  const sql = getSql();
  if (!sql) {
    const store = getMemStore();
    orderedPlayers.forEach((p, idx) => {
      p.seatOrder = idx;
    });
    const chains: MemChain[] = orderedPlayers.map((p, idx) => ({
      roomCode: normalized,
      gameNumber: nextGameNumber,
      chainIndex: idx,
      starterPlayerId: p.id,
      originalPrompt: picked[idx],
    }));
    const gameKey = `${normalized}:${nextGameNumber}`;
    store.chains.set(gameKey, chains);
    store.entries.set(gameKey, []);
    store.hearts.set(gameKey, []);

    data.room.status = "playing";
    data.room.gameNumber = nextGameNumber;
    data.room.currentTurn = 0;
    data.room.totalTurns = totalTurns;
    data.room.turnEndsAt = firstTurnEndsAt;
    data.room.revealIndex = 0;
    data.room.usedPrompts = updatedUsed;
    data.room.lastHeartEventAt = null;
    data.room.lastHeartSlideId = null;
    data.room.version += 1;
  } else {
    // Normalize seat orders 0..n-1
    for (let i = 0; i < orderedPlayers.length; i++) {
      const p = orderedPlayers[i];
      if (p.seatOrder !== i) {
        await sql`
          UPDATE ts_players SET seat_order = ${i} WHERE id = ${p.id} AND room_code = ${normalized}
        `;
      }
      const chainId = `${normalized}:${nextGameNumber}:${i}`;
      await sql`
        INSERT INTO ts_chains (id, room_code, game_number, chain_index, starter_player_id, original_prompt)
        VALUES (${chainId}, ${normalized}, ${nextGameNumber}, ${i}, ${p.id}, ${picked[i]})
      `;
    }

    await sql`
      UPDATE ts_rooms
      SET status = 'playing',
          game_number = ${nextGameNumber},
          current_turn = 0,
          total_turns = ${totalTurns},
          turn_ends_at = ${firstTurnEndsAt},
          reveal_index = 0,
          used_prompts = ${JSON.stringify(updatedUsed)}::jsonb,
          last_heart_event_at = NULL,
          last_heart_slide_id = NULL,
          version = version + 1,
          updated_at = NOW()
      WHERE code = ${normalized}
    `;
  }

  return getRoomSnapshot(normalized, params.hostPlayerId);
}

export async function submitTurnEntry(params: {
  code: string;
  playerId: string;
  turnIndex: number;
  content: string;
  isAutoSubmitted?: boolean;
}): Promise<RoomSnapshot> {
  const normalized = normalizeRoomCode(params.code);
  const data = await loadRoomData(normalized);
  if (!data) throw new GameError("Room not found.", 404);
  if (data.room.status !== "playing") {
    return getRoomSnapshot(normalized, params.playerId);
  }
  if (params.turnIndex !== data.room.currentTurn) {
    // Turn already moved on; return fresh state cleanly
    return getRoomSnapshot(normalized, params.playerId);
  }

  const me = data.players.find((p) => p.id === params.playerId);
  if (!me) throw new GameError("You are not a player in this room.", 403);

  const phase = getTurnPhase(data.room.currentTurn);
  let cleanContent = params.content;

  if (phase === "describe") {
    cleanContent = params.content
      .replace(/[\u0000-\u001F\u007F]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 120);
    if (!cleanContent) {
      cleanContent = TIMEOUT_DESCRIPTION;
    }
  } else {
    if (!cleanContent.startsWith("data:image/")) {
      cleanContent = TIMEOUT_DRAWING_DATA_URL;
    } else if (cleanContent.length > 450_000) {
      throw new GameError("Drawing image is too large.", 413);
    }
  }

  const chainIndex = getChainIndexForPlayer(
    me.seatOrder,
    data.room.currentTurn,
    data.players.length,
  );
  const sql = getSql();

  if (!sql) {
    const store = getMemStore();
    const gameKey = `${normalized}:${data.room.gameNumber}`;
    const list = store.entries.get(gameKey) ?? [];
    const exists = list.some(
      (e) => e.chainIndex === chainIndex && e.turnIndex === data.room.currentTurn,
    );
    if (!exists) {
      list.push({
        roomCode: normalized,
        gameNumber: data.room.gameNumber,
        chainIndex,
        turnIndex: data.room.currentTurn,
        entryType: phase,
        playerId: me.id,
        content: cleanContent,
        isAutoSubmitted: Boolean(params.isAutoSubmitted),
      });
      store.entries.set(gameKey, list);
      data.room.version += 1;
    }
  } else {
    const entryId = `${normalized}:${data.room.gameNumber}:${chainIndex}:${data.room.currentTurn}`;
    await sql`
      INSERT INTO ts_entries (
        id, room_code, game_number, chain_index, turn_index, entry_type, player_id, content, is_auto_submitted
      )
      VALUES (
        ${entryId}, ${normalized}, ${data.room.gameNumber}, ${chainIndex}, ${data.room.currentTurn}, ${phase}, ${me.id}, ${cleanContent}, ${Boolean(params.isAutoSubmitted)}
      )
      ON CONFLICT (room_code, game_number, chain_index, turn_index) DO NOTHING
    `;
    await sql`
      UPDATE ts_rooms SET version = version + 1, updated_at = NOW() WHERE code = ${normalized}
    `;
  }

  await advanceTurnOrReveal(normalized, false);
  return getRoomSnapshot(normalized, params.playerId);
}

export async function forceAdvanceTurn(params: {
  code: string;
  hostPlayerId: string;
}): Promise<RoomSnapshot> {
  const normalized = normalizeRoomCode(params.code);
  const data = await loadRoomData(normalized);
  if (!data) throw new GameError("Room not found.", 404);
  if (data.room.hostPlayerId !== params.hostPlayerId) {
    throw new GameError("Only the host can skip or force-advance.", 403);
  }
  if (data.room.status !== "playing") {
    return getRoomSnapshot(normalized, params.hostPlayerId);
  }

  await advanceTurnOrReveal(normalized, true);
  return getRoomSnapshot(normalized, params.hostPlayerId);
}

export async function navigateReveal(params: {
  code: string;
  hostPlayerId: string;
  action: "next" | "prev" | "finish";
}): Promise<RoomSnapshot> {
  const normalized = normalizeRoomCode(params.code);
  const data = await loadRoomData(normalized);
  if (!data) throw new GameError("Room not found.", 404);
  if (data.room.hostPlayerId !== params.hostPlayerId) {
    throw new GameError("Only the host controls the slideshow.", 403);
  }
  if (data.room.status !== "reveal") {
    return getRoomSnapshot(normalized, params.hostPlayerId);
  }

  const totalSlides =
    data.chains.length * Math.ceil(data.room.totalTurns / 2);
  let nextStatus: RoomStatus = "reveal";
  let nextIndex = data.room.revealIndex;

  if (params.action === "finish") {
    nextStatus = "summary";
  } else if (params.action === "next") {
    if (data.room.revealIndex + 1 >= totalSlides) {
      nextStatus = "summary";
    } else {
      nextIndex = data.room.revealIndex + 1;
    }
  } else if (params.action === "prev") {
    nextIndex = Math.max(0, data.room.revealIndex - 1);
  }

  const sql = getSql();
  if (!sql) {
    data.room.status = nextStatus;
    data.room.revealIndex = nextIndex;
    data.room.version += 1;
  } else {
    await sql`
      UPDATE ts_rooms
      SET status = ${nextStatus},
          reveal_index = ${nextIndex},
          version = version + 1,
          updated_at = NOW()
      WHERE code = ${normalized}
    `;
  }

  return getRoomSnapshot(normalized, params.hostPlayerId);
}

export async function toggleSlideHeart(params: {
  code: string;
  playerId: string;
  slideId: string;
}): Promise<RoomSnapshot> {
  const normalized = normalizeRoomCode(params.code);
  const data = await loadRoomData(normalized);
  if (!data) throw new GameError("Room not found.", 404);
  if (data.room.status !== "reveal" && data.room.status !== "summary") {
    throw new GameError("Hearts can only be tapped during the reveal or summary.", 400);
  }
  if (!data.players.some((p) => p.id === params.playerId)) {
    throw new GameError("Only players in the room can send hearts.", 403);
  }

  const sql = getSql();
  const nowIso = new Date().toISOString();

  if (!sql) {
    const store = getMemStore();
    const gameKey = `${normalized}:${data.room.gameNumber}`;
    const list = store.hearts.get(gameKey) ?? [];
    const existingIdx = list.findIndex(
      (h) => h.slideId === params.slideId && h.playerId === params.playerId,
    );
    if (existingIdx >= 0) {
      list.splice(existingIdx, 1);
    } else {
      list.push({
        roomCode: normalized,
        gameNumber: data.room.gameNumber,
        slideId: params.slideId,
        playerId: params.playerId,
      });
      data.room.lastHeartEventAt = nowIso;
      data.room.lastHeartSlideId = params.slideId;
    }
    store.hearts.set(gameKey, list);
    data.room.version += 1;
  } else {
    const deleted = await sql`
      DELETE FROM ts_hearts
      WHERE room_code = ${normalized}
        AND game_number = ${data.room.gameNumber}
        AND slide_id = ${params.slideId}
        AND player_id = ${params.playerId}
      RETURNING player_id
    `;
    if (deleted.length === 0) {
      await sql`
        INSERT INTO ts_hearts (room_code, game_number, slide_id, player_id)
        VALUES (${normalized}, ${data.room.gameNumber}, ${params.slideId}, ${params.playerId})
        ON CONFLICT (room_code, game_number, slide_id, player_id) DO NOTHING
      `;
      await sql`
        UPDATE ts_rooms
        SET last_heart_event_at = ${nowIso},
            last_heart_slide_id = ${params.slideId},
            version = version + 1,
            updated_at = NOW()
        WHERE code = ${normalized}
      `;
    } else {
      await sql`
        UPDATE ts_rooms
        SET version = version + 1, updated_at = NOW()
        WHERE code = ${normalized}
      `;
    }
  }

  return getRoomSnapshot(normalized, params.playerId);
}

export async function playAgain(params: {
  code: string;
  hostPlayerId: string;
}): Promise<RoomSnapshot> {
  const normalized = normalizeRoomCode(params.code);
  const data = await loadRoomData(normalized);
  if (!data) throw new GameError("Room not found.", 404);
  if (data.room.hostPlayerId !== params.hostPlayerId) {
    throw new GameError("Only the host can start a new round.", 403);
  }

  const sql = getSql();
  if (!sql) {
    data.room.status = "lobby";
    data.room.currentTurn = 0;
    data.room.totalTurns = 0;
    data.room.turnEndsAt = null;
    data.room.revealIndex = 0;
    data.room.lastHeartEventAt = null;
    data.room.lastHeartSlideId = null;
    data.room.version += 1;
  } else {
    await sql`
      UPDATE ts_rooms
      SET status = 'lobby',
          current_turn = 0,
          total_turns = 0,
          turn_ends_at = NULL,
          reveal_index = 0,
          last_heart_event_at = NULL,
          last_heart_slide_id = NULL,
          version = version + 1,
          updated_at = NOW()
      WHERE code = ${normalized}
    `;
  }

  return getRoomSnapshot(normalized, params.hostPlayerId);
}
