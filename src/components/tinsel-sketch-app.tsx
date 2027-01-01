"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Crown,
  FastForward,
  Lock,
  LogIn,
  Palette,
  PenLine,
  Play,
  RotateCcw,
  Share2,
  Sparkles,
  Trophy,
  Unlock,
  User,
  Users,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { DrawingCanvas, type DrawingCanvasHandle } from "@/components/drawing-canvas";
import {
  FairyLightStrip,
  FloatingHeartsOverlay,
  HollyAccent,
  SnowfallBackdrop,
  type FloatingHeart,
} from "@/components/festive-decor";
import { PolaroidCard, TOP_THREE_AWARDS } from "@/components/polaroid-card";
import { SignOutButton } from "@/components/sign-out-button";
import { FESTIVE_AVATARS, FestiveAvatarBadge } from "@/lib/avatars";
import {
  MIN_PLAYERS,
  normalizeRoomCode,
  ROOM_CODE_LENGTH,
  sanitizeDisplayName,
  TIMER_PRESETS,
  type RoomSnapshot,
  type TimerSpeed,
} from "@/lib/game-types";
import {
  isSoundMuted,
  playAwardsFanfare,
  playHeartPopSound,
  playJoinChime,
  playPolaroidFlipSound,
  playSubmitSound,
  playTapSound,
  playTickSound,
  playTurnStartSound,
  setSoundMuted,
} from "@/lib/sound";

const PLAYER_ID_KEY = "tinsel-sketch-player-id";
const DISPLAY_NAME_KEY = "tinsel-sketch-display-name";
const AVATAR_ID_KEY = "tinsel-sketch-avatar-id";

function getOrCreatePlayerId(): string {
  if (typeof window === "undefined") return "";
  let id = window.localStorage.getItem(PLAYER_ID_KEY);
  if (!id) {
    id =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `p_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(PLAYER_ID_KEY, id);
  }
  return id;
}

interface ProfileState {
  loaded: boolean;
  signedIn: boolean;
  displayName: string;
  email: string | null;
}

export function TinselSketchApp({ initialRoomCode }: { initialRoomCode?: string }) {
  const [playerId, setPlayerId] = useState<string>("");
  const [muted, setMuted] = useState<boolean>(false);

  // Auth / profile state
  const [profile, setProfile] = useState<ProfileState>({
    loaded: false,
    signedIn: false,
    displayName: "",
    email: null,
  });
  const [accountOpen, setAccountOpen] = useState(false);
  const [profileNameDraft, setProfileNameDraft] = useState("");
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);

  // Entry / Join form state
  const [entryMode, setEntryMode] = useState<"host" | "join">(
    initialRoomCode ? "join" : "host",
  );
  const [roomCodeInput, setRoomCodeInput] = useState<string>(
    initialRoomCode ? normalizeRoomCode(initialRoomCode) : "",
  );
  const [nameInput, setNameInput] = useState<string>("");
  const [selectedAvatarId, setSelectedAvatarId] = useState<string>(FESTIVE_AVATARS[0].id);
  const [previewRoom, setPreviewRoom] = useState<RoomSnapshot | null>(null);
  const [busy, setBusy] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Active room state
  const [room, setRoom] = useState<RoomSnapshot | null>(null);
  const [clockOffsetMs, setClockOffsetMs] = useState<number>(0);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [editingProfileInLobby, setEditingProfileInLobby] = useState<boolean>(false);

  // Playing phase state
  const canvasRef = useRef<DrawingCanvasHandle | null>(null);
  const [descriptionInput, setDescriptionInput] = useState<string>("");
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [showBlankConfirm, setShowBlankConfirm] = useState<boolean>(false);
  const [submittingTurn, setSubmittingTurn] = useState<boolean>(false);
  const autoSubmittedTurnRef = useRef<string | null>(null);
  const lastTurnKeyRef = useRef<string | null>(null);
  const lastTickSecRef = useRef<number | null>(null);

  // Slideshow & Floating Hearts state
  const [floatingHearts, setFloatingHearts] = useState<FloatingHeart[]>([]);
  const [heartPending, setHeartPending] = useState<boolean>(false);
  const lastHeartTimestampRef = useRef<string | null>(null);
  const lastRevealIndexRef = useRef<number | null>(null);
  const lastStatusRef = useRef<string | null>(null);
  const heartIdCounterRef = useRef<number>(1);

  // Bootstrap client ID, sound preference, localStorage name/avatar, and optional Neon Auth profile
  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      const id = getOrCreatePlayerId();
      const isMuted = isSoundMuted();
      const savedName = window.localStorage.getItem(DISPLAY_NAME_KEY) ?? "";
      const savedAvatar = window.localStorage.getItem(AVATAR_ID_KEY) ?? FESTIVE_AVATARS[0].id;

      await Promise.resolve();
      if (!active) return;

      setPlayerId(id);
      setMuted(isMuted);
      if (savedName) setNameInput(savedName);
      if (FESTIVE_AVATARS.some((a) => a.id === savedAvatar)) {
        setSelectedAvatarId(savedAvatar);
      }

      try {
        const res = await fetch("/api/profile");
        if (!active) return;
        const data = res.ok
          ? ((await res.json()) as {
              signedIn?: boolean;
              displayName?: string;
              email?: string | null;
            })
          : null;
        if (!active || !data) {
          setProfile((p) => ({ ...p, loaded: true }));
          return;
        }
        const dn = data.displayName ?? "";
        setProfile({
          loaded: true,
          signedIn: Boolean(data.signedIn),
          displayName: dn,
          email: data.email ?? null,
        });
        setProfileNameDraft(dn);
        if (data.signedIn && dn && !savedName) {
          setNameInput(dn);
        }
      } catch {
        if (active) setProfile((p) => ({ ...p, loaded: true }));
      }
    };
    void bootstrap();
    return () => {
      active = false;
    };
  }, []);

  const spawnFloatingHearts = useCallback((count = 3) => {
    const batch: FloatingHeart[] = [];
    for (let i = 0; i < count; i++) {
      heartIdCounterRef.current += 1;
      batch.push({
        id: heartIdCounterRef.current,
        leftPct: 18 + Math.random() * 64,
        size: 26 + Math.round(Math.random() * 16),
      });
    }
    setFloatingHearts((prev) => [...prev.slice(-18), ...batch]);
    setTimeout(() => {
      const ids = new Set(batch.map((b) => b.id));
      setFloatingHearts((prev) => prev.filter((h) => !ids.has(h.id)));
    }, 1450);
  }, []);

  const applyRoomSnapshot = useCallback(
    (next: RoomSnapshot) => {
      const serverMs = new Date(next.serverNow).getTime();
      if (Number.isFinite(serverMs)) {
        setClockOffsetMs(serverMs - Date.now());
      }

      // Detect floating hearts from other players
      if (
        next.lastHeartEventAt &&
        lastHeartTimestampRef.current !== null &&
        next.lastHeartEventAt !== lastHeartTimestampRef.current
      ) {
        spawnFloatingHearts(3);
      }
      lastHeartTimestampRef.current = next.lastHeartEventAt;

      // Detect status/turn transitions for festive audio
      if (lastStatusRef.current && lastStatusRef.current !== next.status) {
        if (next.status === "reveal") {
          playPolaroidFlipSound();
        } else if (next.status === "summary") {
          playAwardsFanfare();
        }
      }
      lastStatusRef.current = next.status;

      if (next.status === "reveal") {
        if (
          lastRevealIndexRef.current !== null &&
          lastRevealIndexRef.current !== next.revealIndex
        ) {
          playPolaroidFlipSound();
        }
        lastRevealIndexRef.current = next.revealIndex;
      } else {
        lastRevealIndexRef.current = null;
      }

      if (next.status === "playing") {
        const turnKey = `${next.gameNumber}:${next.currentTurn}`;
        if (lastTurnKeyRef.current !== turnKey) {
          lastTurnKeyRef.current = turnKey;
          setDescriptionInput("");
          setShowBlankConfirm(false);
          setSubmittingTurn(false);
          autoSubmittedTurnRef.current = null;
          lastTickSecRef.current = null;
          playTurnStartSound();
        }
      } else {
        lastTurnKeyRef.current = null;
      }

      setRoom(next);
    },
    [spawnFloatingHearts],
  );

  // If landing directly on /room/[code], fetch room info to see if already joined or preview claimed avatars
  useEffect(() => {
    if (!playerId || !initialRoomCode) return;
    const code = normalizeRoomCode(initialRoomCode);
    if (code.length !== ROOM_CODE_LENGTH) return;

    void fetch(`/api/rooms/${code}?playerId=${encodeURIComponent(playerId)}`, {
      cache: "no-store",
    })
      .then(async (res) => {
        if (!res.ok) {
          const err = (await res.json().catch(() => null)) as { error?: string } | null;
          setErrorMsg(err?.error ?? "Room not found.");
          return;
        }
        const data = (await res.json()) as { room: RoomSnapshot };
        if (data.room.myPlayerId) {
          applyRoomSnapshot(data.room);
        } else {
          setPreviewRoom(data.room);
          // Auto-select first unclaimed avatar
          const taken = new Set(data.room.players.map((p) => p.avatarId));
          setSelectedAvatarId((curr) => {
            if (!taken.has(curr)) return curr;
            const avail = FESTIVE_AVATARS.find((a) => !taken.has(a.id));
            return avail ? avail.id : curr;
          });
        }
      })
      .catch(() => {});
  }, [initialRoomCode, playerId, applyRoomSnapshot]);

  // Live preview of claimed avatars when typing a 4-letter join code on Home screen
  useEffect(() => {
    if (room || entryMode !== "join") return;
    const code = normalizeRoomCode(roomCodeInput);
    if (code.length !== ROOM_CODE_LENGTH) return;

    let cancelled = false;
    const fetchPreview = async () => {
      try {
        const res = await fetch(
          `/api/rooms/${code}?playerId=${encodeURIComponent(playerId || "")}`,
          { cache: "no-store" },
        );
        if (cancelled) return;
        if (!res.ok) {
          setPreviewRoom(null);
          return;
        }
        const data = (await res.json()) as { room: RoomSnapshot };
        if (cancelled) return;
        if (data.room.myPlayerId) {
          applyRoomSnapshot(data.room);
          return;
        }
        setPreviewRoom(data.room);
        const taken = new Set(data.room.players.map((p) => p.avatarId));
        setSelectedAvatarId((curr) => {
          if (!taken.has(curr)) return curr;
          const avail = FESTIVE_AVATARS.find((a) => !taken.has(a.id));
          return avail ? avail.id : curr;
        });
      } catch {
        // Ignore transient errors
      }
    };

    void fetchPreview();
    const timer = window.setInterval(() => void fetchPreview(), 3000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [room, entryMode, roomCodeInput, playerId, applyRoomSnapshot]);

  const activeRoomCode = room?.code ?? null;
  const activeRoomStatus = room?.status ?? null;
  const activeTurnEndsAt = room?.turnEndsAt ?? null;
  const activeGameNumber = room?.gameNumber ?? 0;
  const activeCurrentTurn = room?.currentTurn ?? 0;
  const activeMySubmitted = Boolean(room?.myAssignment?.submitted);

  // Active room polling loop (every 1.3s for snappy real-time multiplayer)
  useEffect(() => {
    if (!activeRoomCode || !playerId) return;
    let active = true;

    const poll = async () => {
      try {
        const res = await fetch(
          `/api/rooms/${activeRoomCode}?playerId=${encodeURIComponent(playerId)}`,
          { cache: "no-store" },
        );
        if (!active || !res.ok) return;
        const data = (await res.json()) as { room: RoomSnapshot };
        if (!active) return;
        // If host kicked this player, exit back to join screen cleanly
        if (!data.room.myPlayerId) {
          setRoom(null);
          setPreviewRoom(data.room);
          setErrorMsg("You were removed from the lobby.");
          return;
        }
        applyRoomSnapshot(data.room);
      } catch {
        // Retry on next interval
      }
    };

    const interval = window.setInterval(() => void poll(), 1300);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [activeRoomCode, playerId, applyRoomSnapshot]);

  const sendAction = useCallback(
    async (
      code: string,
      payload: Record<string, unknown>,
      overridePlayerId?: string,
    ): Promise<RoomSnapshot | null> => {
      setErrorMsg(null);
      const effectivePlayerId = overridePlayerId || playerId || getOrCreatePlayerId();
      if (!playerId && effectivePlayerId) {
        setPlayerId(effectivePlayerId);
      }
      try {
        const res = await fetch(`/api/rooms/${code}/action`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ playerId: effectivePlayerId, ...payload }),
        });
        const data = (await res.json().catch(() => null)) as
          | { room?: RoomSnapshot; error?: string }
          | null;
        if (!res.ok || !data?.room) {
          setErrorMsg(data?.error ?? "Something went wrong.");
          return null;
        }
        applyRoomSnapshot(data.room);
        return data.room;
      } catch {
        setErrorMsg("Connection hiccup — try again!");
        return null;
      }
    },
    [playerId, applyRoomSnapshot],
  );

  // Submit current turn entry (manual or auto-submit on timeout)
  const submitCurrentTurn = useCallback(
    async (isAuto: boolean) => {
      if (!room || room.status !== "playing" || !room.myAssignment) return;
      if (room.myAssignment.submitted || submittingTurn) return;

      const phase = room.myAssignment.phase;
      let content = "";

      if (phase === "draw") {
        if (!isAuto && canvasRef.current && !canvasRef.current.hasStrokes()) {
          setShowBlankConfirm(true);
          return;
        }
        content = canvasRef.current?.exportDataUrl() ?? "";
      } else {
        content = descriptionInput.trim();
        if (!isAuto && !content) {
          setErrorMsg("Type a quick guess before submitting!");
          return;
        }
      }

      setShowBlankConfirm(false);
      setSubmittingTurn(true);
      playSubmitSound();

      await sendAction(room.code, {
        action: "submit",
        turnIndex: room.currentTurn,
        content,
        isAutoSubmitted: isAuto,
      });
      setSubmittingTurn(false);
    },
    [room, submittingTurn, descriptionInput, sendAction],
  );

  // Countdown timer ticker + auto-submit at 0
  useEffect(() => {
    if (activeRoomStatus !== "playing" || !activeTurnEndsAt) {
      return;
    }

    const endsMs = new Date(activeTurnEndsAt).getTime();
    const turnKey = `${activeGameNumber}:${activeCurrentTurn}`;

    const tick = () => {
      const nowServer = Date.now() + clockOffsetMs;
      const remaining = Math.max(0, Math.ceil((endsMs - nowServer) / 1000));
      setSecondsLeft(remaining);

      if (
        remaining <= 5 &&
        remaining > 0 &&
        !activeMySubmitted &&
        lastTickSecRef.current !== remaining
      ) {
        lastTickSecRef.current = remaining;
        playTickSound(remaining <= 3);
      }

      if (
        remaining === 0 &&
        !activeMySubmitted &&
        autoSubmittedTurnRef.current !== turnKey
      ) {
        autoSubmittedTurnRef.current = turnKey;
        void submitCurrentTurn(true);
      }
    };

    const initialTimer = window.setTimeout(tick, 0);
    const id = window.setInterval(tick, 250);
    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(id);
    };
  }, [
    activeRoomStatus,
    activeTurnEndsAt,
    activeGameNumber,
    activeCurrentTurn,
    activeMySubmitted,
    clockOffsetMs,
    submitCurrentTurn,
  ]);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    setSoundMuted(next);
    if (!next) playTapSound();
  };

  const handleSaveProfileName = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = sanitizeDisplayName(profileNameDraft);
    if (!clean) {
      setProfileMsg("Name must be 1–24 characters.");
      return;
    }
    setProfileSaving(true);
    setProfileMsg(null);
    try {
      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: clean }),
      });
      const data = (await res.json().catch(() => null)) as
        | { displayName?: string; error?: string }
        | null;
      if (!res.ok || !data?.displayName) {
        setProfileMsg(data?.error ?? "Could not save name.");
      } else {
        setProfile((p) => ({ ...p, displayName: data.displayName! }));
        setNameInput(data.displayName);
        window.localStorage.setItem(DISPLAY_NAME_KEY, data.displayName);
        setProfileMsg("Saved!");
        playTapSound();
      }
    } finally {
      setProfileSaving(false);
    }
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = sanitizeDisplayName(nameInput);
    if (!cleanName) {
      setErrorMsg("Enter your holiday name first!");
      return;
    }
    const activePlayerId = playerId || getOrCreatePlayerId();
    if (!playerId && activePlayerId) {
      setPlayerId(activePlayerId);
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      window.localStorage.setItem(DISPLAY_NAME_KEY, cleanName);
      window.localStorage.setItem(AVATAR_ID_KEY, selectedAvatarId);

      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          playerId: activePlayerId,
          name: cleanName,
          avatarId: selectedAvatarId,
        }),
      });
      const data = (await res.json().catch(() => null)) as
        | { room?: RoomSnapshot; error?: string }
        | null;
      if (!res.ok || !data?.room) {
        setErrorMsg(data?.error ?? "Could not create room.");
        return;
      }
      playJoinChime();
      applyRoomSnapshot(data.room);
      if (typeof window !== "undefined") {
        window.history.replaceState(null, "", `/room/${data.room.code}`);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = normalizeRoomCode(roomCodeInput);
    const cleanName = sanitizeDisplayName(nameInput);
    if (code.length !== ROOM_CODE_LENGTH) {
      setErrorMsg("Enter a 4-letter room code.");
      return;
    }
    if (!cleanName) {
      setErrorMsg("Enter your holiday name first!");
      return;
    }
    const activePlayerId = playerId || getOrCreatePlayerId();
    if (!playerId && activePlayerId) {
      setPlayerId(activePlayerId);
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      window.localStorage.setItem(DISPLAY_NAME_KEY, cleanName);
      window.localStorage.setItem(AVATAR_ID_KEY, selectedAvatarId);

      const joined = await sendAction(
        code,
        {
          action: "join",
          name: cleanName,
          avatarId: selectedAvatarId,
        },
        activePlayerId,
      );
      if (joined) {
        playJoinChime();
        setEditingProfileInLobby(false);
        if (typeof window !== "undefined") {
          window.history.replaceState(null, "", `/room/${joined.code}`);
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const shareUrl = useMemo(() => {
    if (!room || typeof window === "undefined") return "";
    return `${window.location.origin}/room/${room.code}`;
  }, [room]);

  const handleCopyLink = async () => {
    if (!shareUrl) return;
    playTapSound();
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setCopiedLink(false);
    }
  };

  const handleShareInvite = async () => {
    if (!room || !shareUrl) return;
    playTapSound();
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: `Join Tinsel Sketch (${room.code})`,
          text: `Join our Christmas drawing party! Room code: ${room.code}`,
          url: shareUrl,
        });
        return;
      } catch {
        // Fallback to copy
      }
    }
    await handleCopyLink();
  };

  const handleToggleHeart = async (slideId: string) => {
    if (!room || heartPending) return;
    setHeartPending(true);
    const targetSlide = room.slides.find((s) => s.slideId === slideId);
    if (targetSlide && !targetSlide.likedByMe) {
      playHeartPopSound();
      spawnFloatingHearts(4);
    } else {
      playTapSound();
    }
    await sendAction(room.code, { action: "heart", slideId });
    setHeartPending(false);
  };

  const isHost = Boolean(room && room.hostPlayerId === playerId);

  const takenAvatars = useMemo(() => {
    const source = room ?? previewRoom;
    const set = new Set<string>();
    if (!source) return set;
    for (const p of source.players) {
      if (p.id !== playerId) {
        set.add(p.avatarId);
      }
    }
    return set;
  }, [room, previewRoom, playerId]);

  const rankedSlides = useMemo(() => {
    if (!room) return [];
    return [...room.slides].sort((a, b) => {
      if (b.heartCount !== a.heartCount) return b.heartCount - a.heartCount;
      if (a.chainIndex !== b.chainIndex) return a.chainIndex - b.chainIndex;
      return a.pairIndex - b.pairIndex;
    });
  }, [room]);

  const currentRevealSlide =
    room && room.status === "reveal"
      ? room.slides[Math.min(room.revealIndex, Math.max(0, room.slides.length - 1))] ?? null
      : null;

  const currentTurnTotalSeconds = useMemo(() => {
    if (!room || !room.turnPhase) return 60;
    const preset = TIMER_PRESETS[room.timerSpeed] ?? TIMER_PRESETS.normal;
    return room.turnPhase === "draw" ? preset.drawSeconds : preset.describeSeconds;
  }, [room]);

  return (
    <div className="relative flex min-h-dvh flex-1 flex-col overflow-x-hidden">
      <SnowfallBackdrop />
      <FloatingHeartsOverlay hearts={floatingHearts} />

      {/* Festive Twinkling Fairy Light Border */}
      <div className="relative z-20">
        <FairyLightStrip count={14} />
      </div>

      {/* Compact Top Navigation Bar */}
      <header className="relative z-20 mx-auto flex w-full max-w-lg items-center justify-between px-4 pb-2">
        <button
          type="button"
          onClick={() => {
            if (room && room.status === "lobby") {
              playTapSound();
            }
          }}
          className="flex items-center gap-2 text-left"
        >
          <HollyAccent className="h-7 w-7 shrink-0" />
          <div>
            <h1 className="font-display text-xl leading-none font-bold tracking-tight text-[#FFFDF7] drop-shadow-sm">
              Tinsel Sketch
            </h1>
            <p className="text-[11px] font-bold tracking-wide text-[#FDE68A]/90">
              Holiday Party Telestrations
            </p>
          </div>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={muted ? "Unmute sound effects" : "Mute sound effects"}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[#FDE68A]/30 bg-[#092A20]/80 text-[#FFFDF7] transition-all hover:bg-[#14533D] active:scale-95"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>

          {profile.signedIn ? (
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setAccountOpen((v) => !v);
                setProfileMsg(null);
              }}
              className="flex h-10 items-center gap-1.5 rounded-full border border-[#FDE68A]/40 bg-[#14533D]/90 px-3 text-xs font-extrabold text-[#FFFDF7] transition-all hover:bg-[#166534] active:scale-95"
            >
              <User className="h-3.5 w-3.5 text-[#FDE68A]" />
              <span className="max-w-[84px] truncate">
                {profile.displayName || "Account"}
              </span>
            </button>
          ) : (
            <Link
              href="/auth"
              className="flex h-10 items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 text-xs font-bold text-[#FFFDF7] transition-all hover:bg-white/15 active:scale-95"
            >
              <LogIn className="h-3.5 w-3.5 text-[#FDE68A]" />
              <span>Sign in</span>
            </Link>
          )}
        </div>
      </header>

      {/* Signed-in Account Popover (Display Name + Sign Out) */}
      {accountOpen && profile.signedIn && (
        <div className="relative z-30 mx-auto w-full max-w-lg px-4 pb-2">
          <div className="animate-card-pop rounded-2xl border-2 border-[#FDE68A]/50 bg-[#092A20]/95 p-4 shadow-xl backdrop-blur-md">
            <div className="flex items-center justify-between">
              <p className="font-display text-sm font-bold text-[#FDE68A]">
                Your Account
              </p>
              <button
                type="button"
                onClick={() => setAccountOpen(false)}
                className="rounded-lg p-1 text-white/70 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {profile.email && (
              <p className="mt-0.5 text-xs text-white/60">{profile.email}</p>
            )}
            <form onSubmit={handleSaveProfileName} className="mt-3 flex gap-2">
              <input
                type="text"
                value={profileNameDraft}
                onChange={(e) => setProfileNameDraft(e.target.value)}
                maxLength={24}
                placeholder="Display name"
                className="h-10 flex-1 rounded-xl border border-white/20 bg-white/10 px-3 text-sm font-bold text-white placeholder:text-white/40 focus:border-[#FDE68A] focus:outline-none"
              />
              <button
                type="submit"
                disabled={profileSaving}
                className="h-10 rounded-xl bg-[#EAB308] px-3.5 text-xs font-extrabold text-[#092A20] transition-transform active:scale-95 disabled:opacity-50"
              >
                {profileSaving ? "…" : "Save"}
              </button>
            </form>
            {profileMsg && (
              <p className="mt-1.5 text-xs font-bold text-[#FDE68A]">{profileMsg}</p>
            )}
            <div className="mt-3 flex justify-end border-t border-white/10 pt-2.5">
              <SignOutButton className="rounded-lg border border-red-400/40 bg-red-900/40 px-3 py-1.5 text-xs font-bold text-red-100 hover:bg-red-800/60" />
            </div>
          </div>
        </div>
      )}

      {/* Global Error Toast */}
      {errorMsg && (
        <div className="relative z-30 mx-auto w-full max-w-lg px-4 pb-2">
          <div className="animate-card-pop flex items-center justify-between gap-2 rounded-xl border-2 border-[#FCA5A5] bg-[#991B1B] px-3.5 py-2.5 text-sm font-bold text-[#FFFDF7] shadow-lg">
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="rounded-lg p-1 hover:bg-white/10"
              aria-label="Dismiss error"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content Container */}
      <main className="relative z-10 mx-auto flex w-full max-w-lg flex-1 flex-col px-4 pb-8">
        {/* =================================================================
            SCREEN 1: HOME / JOIN ROOM
        ================================================================== */}
        {!room && (
          <section className="animate-card-pop flex flex-1 flex-col justify-center gap-4 py-2">
            {/* Festive Hero Banner */}
            <div className="overflow-hidden rounded-3xl border-2 border-[#FDE68A]/50 bg-[#092A20]/85 shadow-2xl backdrop-blur-sm">
              <div className="candy-stripe h-2.5 w-full" />
              <div className="p-5">
                {/* Mode Toggle: Host vs Join */}
                <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[#071F17] p-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEntryMode("host");
                      setErrorMsg(null);
                      playTapSound();
                    }}
                    className={`flex h-11 items-center justify-center gap-1.5 rounded-xl font-display text-sm font-bold transition-all active:scale-95 ${
                      entryMode === "host"
                        ? "bg-[#B91C1C] text-[#FFFDF7] shadow-md"
                        : "text-white/70 hover:text-white"
                    }`}
                  >
                    <Sparkles className="h-4 w-4 text-[#FDE68A]" />
                    Host Party
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEntryMode("join");
                      setErrorMsg(null);
                      playTapSound();
                    }}
                    className={`flex h-11 items-center justify-center gap-1.5 rounded-xl font-display text-sm font-bold transition-all active:scale-95 ${
                      entryMode === "join"
                        ? "bg-[#15803D] text-[#FFFDF7] shadow-md"
                        : "text-white/70 hover:text-white"
                    }`}
                  >
                    <Users className="h-4 w-4 text-[#FDE68A]" />
                    Join Room
                  </button>
                </div>

                <form
                  onSubmit={entryMode === "host" ? handleCreateRoom : handleJoinRoom}
                  className="mt-4 flex flex-col gap-4"
                >
                  {entryMode === "join" && (
                    <div>
                      <label
                        htmlFor="room-code-input"
                        className="mb-1.5 block text-xs font-extrabold tracking-wider text-[#FDE68A] uppercase"
                      >
                        4-Letter Room Code
                      </label>
                      <input
                        id="room-code-input"
                        type="text"
                        inputMode="text"
                        autoCapitalize="characters"
                        autoCorrect="off"
                        spellCheck={false}
                        maxLength={ROOM_CODE_LENGTH}
                        value={roomCodeInput}
                        onChange={(e) => {
                          const next = normalizeRoomCode(e.target.value);
                          setRoomCodeInput(next);
                          if (next.length !== ROOM_CODE_LENGTH) {
                            setPreviewRoom(null);
                          }
                        }}
                        placeholder="NOEL"
                        className="h-14 w-full rounded-2xl border-2 border-[#FDE68A]/50 bg-[#071F17] text-center font-display text-3xl font-bold tracking-[0.35em] text-[#FFFDF7] uppercase placeholder:text-white/20 focus:border-[#FDE68A] focus:outline-none"
                      />
                      {previewRoom && (
                        <p className="mt-1.5 text-center text-xs font-bold text-emerald-300">
                          Room found! {previewRoom.players.length} player
                          {previewRoom.players.length === 1 ? "" : "s"} in lobby
                          {previewRoom.isLocked ? " (Locked)" : ""}
                        </p>
                      )}
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="display-name-input"
                      className="mb-1.5 block text-xs font-extrabold tracking-wider text-[#FDE68A] uppercase"
                    >
                      Your Holiday Name
                    </label>
                    <input
                      id="display-name-input"
                      type="text"
                      maxLength={24}
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      placeholder="e.g. Jingle Bell Jess"
                      className="h-12 w-full rounded-2xl border-2 border-white/20 bg-[#071F17] px-4 text-base font-bold text-[#FFFDF7] placeholder:text-white/35 focus:border-[#FDE68A] focus:outline-none"
                    />
                  </div>

                  {/* 16 Festive Avatar Picker */}
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-xs font-extrabold tracking-wider text-[#FDE68A] uppercase">
                        Pick Your Character
                      </span>
                      <span className="text-xs font-bold text-white/75">
                        {FESTIVE_AVATARS.find((a) => a.id === selectedAvatarId)?.name}
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      {FESTIVE_AVATARS.map((avatar) => {
                        const isTaken = entryMode === "join" && takenAvatars.has(avatar.id);
                        const isSelected = selectedAvatarId === avatar.id && !isTaken;
                        return (
                          <button
                            key={avatar.id}
                            type="button"
                            disabled={isTaken}
                            onClick={() => {
                              setSelectedAvatarId(avatar.id);
                              playTapSound();
                            }}
                            className={`relative flex flex-col items-center gap-1 rounded-2xl border-2 p-2 transition-all active:scale-95 ${
                              isTaken
                                ? "cursor-not-allowed border-white/10 bg-white/5 opacity-35 grayscale"
                                : isSelected
                                  ? "scale-[1.03] border-[#FDE68A] bg-[#14533D] shadow-[0_0_16px_rgba(253,230,138,0.3)]"
                                  : "border-white/10 bg-white/5 hover:border-white/30 hover:bg-white/10"
                            }`}
                          >
                            <FestiveAvatarBadge avatarId={avatar.id} size="md" />
                            <span className="w-full truncate text-center text-[10px] font-extrabold text-[#FFFDF7]">
                              {isTaken ? "Taken" : avatar.name}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="mt-1 flex h-14 w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#FDE68A] bg-gradient-to-b from-[#DC2626] to-[#991B1B] font-display text-lg font-bold text-[#FFFDF7] shadow-[0_10px_25px_rgba(185,28,28,0.45)] transition-all hover:brightness-110 active:scale-[0.98] disabled:opacity-50"
                  >
                    {busy ? (
                      <span>Setting up the sleigh…</span>
                    ) : entryMode === "host" ? (
                      <>
                        <Sparkles className="h-5 w-5 text-[#FDE68A]" />
                        <span>Create Party Room</span>
                      </>
                    ) : (
                      <>
                        <Play className="h-5 w-5 fill-[#FDE68A] text-[#FDE68A]" />
                        <span>Join Holiday Party</span>
                      </>
                    )}
                  </button>
                </form>
              </div>
            </div>
          </section>
        )}

        {/* =================================================================
            SCREEN 2: LOBBY
        ================================================================== */}
        {room && room.status === "lobby" && (
          <section className="animate-card-pop flex flex-1 flex-col gap-4 py-1">
            {/* Room Code & Share Card */}
            <div className="overflow-hidden rounded-3xl border-2 border-[#FDE68A]/60 bg-[#092A20]/90 shadow-xl">
              <div className="candy-stripe h-2.5 w-full" />
              <div className="p-4 text-center">
                <p className="text-xs font-extrabold tracking-widest text-[#FDE68A] uppercase">
                  Room Code — Share with Friends
                </p>
                <div className="mt-1 flex items-center justify-center gap-2">
                  <span className="font-display text-5xl font-bold tracking-[0.22em] text-[#FFFDF7] drop-shadow">
                    {room.code}
                  </span>
                  {room.isLocked && (
                    <span className="rounded-full bg-red-600/90 px-2.5 py-1 text-[10px] font-extrabold text-white uppercase">
                      Locked
                    </span>
                  )}
                </div>

                <div className="mt-3 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyLink()}
                    className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#FDE68A]/40 bg-[#14533D] px-3 text-sm font-extrabold text-[#FFFDF7] transition-all hover:bg-[#166534] active:scale-95"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="h-4 w-4 text-[#FDE68A]" />
                        <span>Link Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4 text-[#FDE68A]" />
                        <span>Copy Invite Link</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleShareInvite()}
                    className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-4 text-sm font-extrabold text-[#FFFDF7] transition-all hover:bg-white/15 active:scale-95"
                  >
                    <Share2 className="h-4 w-4 text-[#FDE68A]" />
                    <span>Share</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Players in Lobby */}
            <div className="rounded-3xl border-2 border-white/15 bg-[#092A20]/85 p-4 shadow-lg">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-[#FDE68A]" />
                  <h2 className="font-display text-base font-bold text-[#FFFDF7]">
                    Party Guests ({room.players.length})
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    const me = room.players.find((p) => p.id === playerId);
                    if (me) {
                      setNameInput(me.name);
                      setSelectedAvatarId(me.avatarId);
                    }
                    setEditingProfileInLobby((v) => !v);
                  }}
                  className="text-xs font-extrabold text-[#FDE68A] underline-offset-2 hover:underline"
                >
                  {editingProfileInLobby ? "Close" : "Edit Me"}
                </button>
              </div>

              {editingProfileInLobby && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const clean = sanitizeDisplayName(nameInput);
                    if (!clean) return;
                    const updated = await sendAction(room.code, {
                      action: "join",
                      name: clean,
                      avatarId: selectedAvatarId,
                    });
                    if (updated) {
                      window.localStorage.setItem(DISPLAY_NAME_KEY, clean);
                      window.localStorage.setItem(AVATAR_ID_KEY, selectedAvatarId);
                      setEditingProfileInLobby(false);
                      playTapSound();
                    }
                  }}
                  className="mb-4 rounded-2xl border border-[#FDE68A]/35 bg-[#071F17] p-3"
                >
                  <input
                    type="text"
                    maxLength={24}
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    className="h-10 w-full rounded-xl border border-white/20 bg-white/10 px-3 text-sm font-bold text-white focus:border-[#FDE68A] focus:outline-none"
                  />
                  <div className="mt-2.5 grid grid-cols-8 gap-1.5">
                    {FESTIVE_AVATARS.map((av) => {
                      const taken = takenAvatars.has(av.id);
                      const sel = selectedAvatarId === av.id;
                      return (
                        <button
                          key={av.id}
                          type="button"
                          disabled={taken}
                          onClick={() => setSelectedAvatarId(av.id)}
                          className={`flex items-center justify-center rounded-full p-0.5 transition-all ${
                            taken
                              ? "opacity-25 grayscale"
                              : sel
                                ? "ring-2 ring-[#FDE68A]"
                                : "opacity-80 hover:opacity-100"
                          }`}
                        >
                          <FestiveAvatarBadge avatarId={av.id} size="sm" />
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="submit"
                    className="mt-3 h-10 w-full rounded-xl bg-[#EAB308] font-display text-sm font-bold text-[#092A20] active:scale-95"
                  >
                    Save Changes
                  </button>
                </form>
              )}

              <ul className="grid grid-cols-2 gap-2">
                {room.players.map((p) => (
                  <li
                    key={p.id}
                    className={`flex items-center justify-between gap-2 rounded-2xl border p-2.5 ${
                      p.id === playerId
                        ? "border-[#FDE68A]/60 bg-[#14533D]/80"
                        : "border-white/10 bg-white/5"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <FestiveAvatarBadge avatarId={p.avatarId} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-extrabold text-[#FFFDF7]">
                          {p.name}
                        </p>
                        {p.isHost && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-extrabold text-[#FDE68A]">
                            <Crown className="h-3 w-3" /> Host
                          </span>
                        )}
                      </div>
                    </div>
                    {isHost && !p.isHost && (
                      <button
                        type="button"
                        onClick={() => {
                          playTapSound();
                          void sendAction(room.code, {
                            action: "kick",
                            targetPlayerId: p.id,
                          });
                        }}
                        aria-label={`Remove ${p.name}`}
                        className="rounded-lg p-1.5 text-white/40 hover:bg-red-900/50 hover:text-red-200"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>

              <p className="mt-3 text-center text-xs font-semibold text-white/65">
                {room.players.length < MIN_PLAYERS
                  ? `Waiting for ${MIN_PLAYERS - room.players.length} more player${
                      MIN_PLAYERS - room.players.length === 1 ? "" : "s"
                    } (4–10 recommended)`
                  : "4–10 players recommended • Ready to jingle!"}
              </p>
            </div>

            {/* Host Settings & Start Game (Bottom Thumb Zone) */}
            <div className="mt-auto rounded-3xl border-2 border-[#FDE68A]/40 bg-[#092A20]/90 p-4 shadow-xl">
              <div className="mb-3 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-extrabold tracking-wider text-[#FDE68A] uppercase">
                  <Clock className="h-4 w-4" />
                  Timer Speed
                </span>
                {isHost && (
                  <button
                    type="button"
                    onClick={() => {
                      playTapSound();
                      void sendAction(room.code, {
                        action: "settings",
                        isLocked: !room.isLocked,
                      });
                    }}
                    className={`flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-extrabold transition-all active:scale-95 ${
                      room.isLocked
                        ? "border-red-400/60 bg-red-900/50 text-red-100"
                        : "border-white/20 bg-white/10 text-white/90"
                    }`}
                  >
                    {room.isLocked ? (
                      <>
                        <Lock className="h-3.5 w-3.5" /> Locked
                      </>
                    ) : (
                      <>
                        <Unlock className="h-3.5 w-3.5" /> Unlocked
                      </>
                    )}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(["fast", "normal", "relaxed"] as TimerSpeed[]).map((speed) => {
                  const preset = TIMER_PRESETS[speed];
                  const active = room.timerSpeed === speed;
                  return (
                    <button
                      key={speed}
                      type="button"
                      disabled={!isHost}
                      onClick={() => {
                        playTapSound();
                        void sendAction(room.code, {
                          action: "settings",
                          timerSpeed: speed,
                        });
                      }}
                      className={`flex flex-col items-center rounded-2xl border-2 px-2 py-2.5 text-center transition-all ${
                        active
                          ? "border-[#FDE68A] bg-[#14533D] text-[#FFFDF7] shadow-md"
                          : "border-white/10 bg-white/5 text-white/70"
                      } ${isHost ? "cursor-pointer active:scale-95" : "cursor-default"}`}
                    >
                      <span className="font-display text-sm font-bold">{preset.label}</span>
                      <span className="text-[10px] font-bold text-[#FDE68A]/90">
                        {preset.drawSeconds}s / {preset.describeSeconds}s
                      </span>
                    </button>
                  );
                })}
              </div>

              {isHost ? (
                <button
                  type="button"
                  disabled={room.players.length < MIN_PLAYERS}
                  onClick={() => {
                    playTapSound();
                    void sendAction(room.code, { action: "start" });
                  }}
                  className="mt-4 flex h-14 w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#FDE68A] bg-gradient-to-b from-[#DC2626] to-[#991B1B] font-display text-lg font-bold text-[#FFFDF7] shadow-[0_10px_24px_rgba(185,28,28,0.45)] transition-all hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Play className="h-5 w-5 fill-[#FDE68A] text-[#FDE68A]" />
                  <span>
                    {room.players.length < MIN_PLAYERS
                      ? `Need ${MIN_PLAYERS}+ Players to Start`
                      : "Start Christmas Game!"}
                  </span>
                </button>
              ) : (
                <div className="mt-4 flex h-12 items-center justify-center rounded-2xl border border-white/15 bg-white/5 text-sm font-bold text-[#FDE68A]">
                  Waiting for the host to start the sleigh…
                </div>
              )}
            </div>
          </section>
        )}

        {/* =================================================================
            SCREEN 3: PLAYING (DRAW OR DESCRIBE)
        ================================================================== */}
        {room && room.status === "playing" && room.myAssignment && (
          <section className="flex flex-1 flex-col gap-3 py-1">
            {/* Compact HUD: Turn, Timer Bar, Done Count */}
            <div className="rounded-2xl border border-[#FDE68A]/40 bg-[#092A20]/90 p-3 shadow-lg">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#14533D] px-3 py-1 font-display text-xs font-bold text-[#FFFDF7]">
                  {room.myAssignment.phase === "draw" ? (
                    <Palette className="h-3.5 w-3.5 text-[#FDE68A]" />
                  ) : (
                    <PenLine className="h-3.5 w-3.5 text-[#FDE68A]" />
                  )}
                  Turn {room.currentTurn + 1}/{room.totalTurns} •{" "}
                  {room.myAssignment.phase === "draw" ? "Draw!" : "Describe!"}
                </span>

                <span
                  className={`font-display text-xl font-bold tabular-nums ${
                    secondsLeft !== null && secondsLeft <= 10
                      ? "animate-pulse text-[#FCA5A5]"
                      : "text-[#FDE68A]"
                  }`}
                >
                  {secondsLeft !== null ? `${secondsLeft}s` : "--"}
                </span>

                <span className="text-xs font-extrabold text-white/80">
                  {room.submittedCount}/{room.players.length} done
                </span>
              </div>

              {/* Candy-striped countdown progress bar */}
              <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#071F17]">
                <div
                  className="candy-stripe-subtle h-full rounded-full transition-[width] duration-300"
                  style={{
                    width: `${
                      secondsLeft !== null
                        ? Math.min(
                            100,
                            Math.max(0, (secondsLeft / currentTurnTotalSeconds) * 100),
                          )
                        : 100
                    }%`,
                  }}
                />
              </div>
            </div>

            {/* Already Submitted -> Cozy Waiting View */}
            {room.myAssignment.submitted ? (
              <div className="animate-card-pop flex flex-1 flex-col items-center justify-center gap-4 rounded-3xl border-2 border-[#FDE68A]/40 bg-[#092A20]/85 p-6 text-center shadow-xl">
                <CheckCircle2 className="h-14 w-14 text-emerald-400" />
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#FFFDF7]">
                    Wrapped &amp; Sent!
                  </h2>
                  <p className="mt-1 text-sm font-semibold text-white/75">
                    Waiting for the rest of the elves to finish…
                  </p>
                </div>

                <ul className="mt-2 grid w-full grid-cols-2 gap-2">
                  {room.players.map((p) => (
                    <li
                      key={p.id}
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-bold ${
                        p.hasSubmitted
                          ? "border-emerald-400/50 bg-emerald-950/60 text-emerald-100"
                          : "border-white/10 bg-white/5 text-white/60"
                      }`}
                    >
                      <FestiveAvatarBadge avatarId={p.avatarId} size="xs" />
                      <span className="flex-1 truncate">{p.name}</span>
                      {p.hasSubmitted ? (
                        <Check className="h-4 w-4 shrink-0 text-emerald-400" />
                      ) : (
                        <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-[#FDE68A]" />
                      )}
                    </li>
                  ))}
                </ul>

                {isHost && (
                  <button
                    type="button"
                    onClick={() => {
                      playTapSound();
                      void sendAction(room.code, { action: "force_advance" });
                    }}
                    className="mt-3 flex h-11 items-center gap-1.5 rounded-xl border border-[#FDE68A]/40 bg-[#B91C1C]/80 px-4 text-xs font-extrabold text-[#FFFDF7] transition-all hover:bg-[#DC2626] active:scale-95"
                  >
                    <FastForward className="h-4 w-4" />
                    <span>Host Skip / Force Advance</span>
                  </button>
                )}
              </div>
            ) : room.myAssignment.phase === "draw" ? (
              /* DRAWING PHASE */
              <div className="flex flex-1 flex-col items-center gap-3">
                {/* Prompt Banner */}
                <div className="cozy-paper w-full rounded-2xl border-2 border-[#EAB308] px-4 py-3 text-center text-slate-900 shadow-md">
                  <p className="text-[11px] font-extrabold tracking-widest text-[#B91C1C] uppercase">
                    {room.currentTurn === 0
                      ? "Your Festive Prompt — Draw This!"
                      : `${room.myAssignment.previousPlayerName ?? "Someone"} described:`}
                  </p>
                  <p className="font-hand mt-0.5 text-3xl leading-tight font-bold text-slate-900">
                    &ldquo;{room.myAssignment.promptText}&rdquo;
                  </p>
                </div>

                {/* 1:1 Drawing Canvas + Thumb Toolbar */}
                <DrawingCanvas
                  key={`${room.gameNumber}:${room.currentTurn}`}
                  ref={canvasRef}
                  disabled={submittingTurn}
                />

                {/* Blank Canvas Confirmation Dialog */}
                {showBlankConfirm && (
                  <div className="animate-card-pop w-full max-w-[440px] rounded-2xl border-2 border-[#FDE68A] bg-[#991B1B] p-3.5 text-center shadow-xl">
                    <p className="font-display text-sm font-bold text-[#FFFDF7]">
                      Your canvas is completely blank! Submit anyway?
                    </p>
                    <div className="mt-2.5 flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setShowBlankConfirm(false);
                          playTapSound();
                        }}
                        className="h-11 flex-1 rounded-xl bg-white/15 font-display text-sm font-bold text-white active:scale-95"
                      >
                        Keep Drawing
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowBlankConfirm(false);
                          setSubmittingTurn(true);
                          playSubmitSound();
                          const dataUrl = canvasRef.current?.exportDataUrl() ?? "";
                          void sendAction(room.code, {
                            action: "submit",
                            turnIndex: room.currentTurn,
                            content: dataUrl,
                            isAutoSubmitted: false,
                          }).finally(() => setSubmittingTurn(false));
                        }}
                        className="h-11 flex-1 rounded-xl bg-[#FDE68A] font-display text-sm font-bold text-[#092A20] active:scale-95"
                      >
                        Submit Blank
                      </button>
                    </div>
                  </div>
                )}

                {/* Primary Done Button in Thumb Zone */}
                <div className="mt-auto flex w-full max-w-[440px] flex-col gap-2">
                  <button
                    type="button"
                    disabled={submittingTurn}
                    onClick={() => void submitCurrentTurn(false)}
                    className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#FDE68A] bg-gradient-to-b from-[#16A34A] to-[#15803D] font-display text-lg font-bold text-[#FFFDF7] shadow-[0_8px_20px_rgba(21,128,61,0.45)] transition-all hover:brightness-110 active:scale-[0.98] disabled:opacity-50"
                  >
                    <Check className="h-5 w-5" />
                    <span>{submittingTurn ? "Sending…" : "Done! Send Drawing"}</span>
                  </button>

                  {isHost && (
                    <button
                      type="button"
                      onClick={() => {
                        playTapSound();
                        void sendAction(room.code, { action: "force_advance" });
                      }}
                      className="flex h-9 items-center justify-center gap-1 text-xs font-bold text-white/60 hover:text-[#FDE68A]"
                    >
                      <FastForward className="h-3.5 w-3.5" />
                      Host Skip / Force Advance
                    </button>
                  )}
                </div>
              </div>
            ) : (
              /* DESCRIBING PHASE */
              <div className="flex flex-1 flex-col items-center gap-3">
                <div className="cozy-paper w-full max-w-[440px] rounded-2xl border-2 border-[#E7D8BE] p-3 text-slate-900 shadow-xl">
                  <p className="mb-2 text-center text-xs font-extrabold tracking-wider text-[#0D3B2E] uppercase">
                    What did {room.myAssignment.previousPlayerName ?? "your friend"} draw?
                  </p>
                  <div className="aspect-square w-full overflow-hidden rounded-xl border-2 border-[#E5DAC5] bg-white">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={room.myAssignment.drawingDataUrl}
                      alt="Previous player's holiday drawing"
                      className="h-full w-full object-contain"
                    />
                  </div>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void submitCurrentTurn(false);
                  }}
                  className="mt-auto flex w-full max-w-[440px] flex-col gap-2.5"
                >
                  <input
                    type="text"
                    maxLength={120}
                    value={descriptionInput}
                    onChange={(e) => setDescriptionInput(e.target.value)}
                    placeholder="Describe this masterpiece…"
                    autoFocus
                    className="h-14 w-full rounded-2xl border-2 border-[#FDE68A] bg-[#071F17] px-4 text-base font-bold text-[#FFFDF7] placeholder:text-white/40 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={submittingTurn}
                    className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#FDE68A] bg-gradient-to-b from-[#DC2626] to-[#991B1B] font-display text-lg font-bold text-[#FFFDF7] shadow-[0_8px_20px_rgba(185,28,28,0.45)] transition-all hover:brightness-110 active:scale-[0.98] disabled:opacity-50"
                  >
                    <Check className="h-5 w-5" />
                    <span>{submittingTurn ? "Sending…" : "Done! Pass It On"}</span>
                  </button>

                  {isHost && (
                    <button
                      type="button"
                      onClick={() => {
                        playTapSound();
                        void sendAction(room.code, { action: "force_advance" });
                      }}
                      className="flex h-9 items-center justify-center gap-1 text-xs font-bold text-white/60 hover:text-[#FDE68A]"
                    >
                      <FastForward className="h-3.5 w-3.5" />
                      Host Skip / Force Advance
                    </button>
                  )}
                </form>
              </div>
            )}
          </section>
        )}

        {/* =================================================================
            SCREEN 4: SYNCED POLAROID SLIDESHOW REVEAL
        ================================================================== */}
        {room && room.status === "reveal" && currentRevealSlide && (
          <section className="flex flex-1 flex-col items-center gap-3 py-1">
            {/* Chain Header Pill */}
            <div className="flex w-full items-center justify-between rounded-2xl border border-[#FDE68A]/40 bg-[#092A20]/90 px-3.5 py-2.5 shadow-md">
              <div className="flex min-w-0 items-center gap-2">
                <FestiveAvatarBadge
                  avatarId={currentRevealSlide.chainStarterAvatarId}
                  size="xs"
                />
                <span className="truncate font-display text-sm font-bold text-[#FFFDF7]">
                  {currentRevealSlide.chainStarterName}&apos;s Chain
                </span>
              </div>
              <span className="shrink-0 rounded-full bg-[#14533D] px-2.5 py-1 text-xs font-extrabold text-[#FDE68A]">
                Slide {room.revealIndex + 1} / {room.slides.length}
              </span>
            </div>

            {/* Vintage Polaroid Card */}
            <PolaroidCard
              key={currentRevealSlide.slideId}
              slide={currentRevealSlide}
              onToggleHeart={(id) => void handleToggleHeart(id)}
              heartPending={heartPending}
              stagedReveal
            />

            {/* Host Synced Slideshow Controls (Bottom Thumb Zone) */}
            <div className="mt-auto w-full pt-1">
              {isHost ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={room.revealIndex === 0}
                    onClick={() => {
                      playTapSound();
                      void sendAction(room.code, {
                        action: "reveal_nav",
                        navAction: "prev",
                      });
                    }}
                    className="flex h-14 w-16 shrink-0 items-center justify-center rounded-2xl border-2 border-white/20 bg-white/10 text-[#FFFDF7] transition-all hover:bg-white/15 active:scale-95 disabled:opacity-35"
                    aria-label="Previous slide"
                  >
                    <ChevronLeft className="h-6 w-6" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      playTapSound();
                      void sendAction(room.code, {
                        action: "reveal_nav",
                        navAction: "next",
                      });
                    }}
                    className="flex h-14 flex-1 items-center justify-center gap-2 rounded-2xl border-2 border-[#FDE68A] bg-gradient-to-b from-[#DC2626] to-[#991B1B] font-display text-lg font-bold text-[#FFFDF7] shadow-[0_10px_24px_rgba(185,28,28,0.45)] transition-all hover:brightness-110 active:scale-[0.98]"
                  >
                    {room.revealIndex + 1 >= room.slides.length ? (
                      <>
                        <Trophy className="h-5 w-5 text-[#FDE68A]" />
                        <span>See Party Awards!</span>
                      </>
                    ) : (
                      <>
                        <span>Next Slide</span>
                        <ChevronRight className="h-5 w-5" />
                      </>
                    )}
                  </button>
                </div>
              ) : (
                <div className="flex h-12 items-center justify-center rounded-2xl border border-white/15 bg-[#092A20]/80 text-xs font-extrabold text-[#FDE68A]">
                  Tap the ❤️ to vote! Host controls Next Slide.
                </div>
              )}
            </div>
          </section>
        )}

        {/* =================================================================
            SCREEN 5: END-OF-GAME PARTY AWARDS SUMMARY
        ================================================================== */}
        {room && room.status === "summary" && (
          <section className="animate-card-pop flex flex-1 flex-col gap-4 py-1">
            <div className="overflow-hidden rounded-3xl border-2 border-[#FDE68A] bg-[#092A20]/90 text-center shadow-2xl">
              <div className="candy-stripe h-2.5 w-full" />
              <div className="p-5">
                <Trophy className="mx-auto h-10 w-10 text-[#FDE68A]" />
                <h2 className="font-display mt-2 text-2xl font-bold text-[#FFFDF7]">
                  Holiday Party Awards!
                </h2>
                <p className="mt-1 text-xs font-bold text-[#FDE68A]/90">
                  Every Polaroid from this round, ranked by your hearts
                </p>
              </div>
            </div>

            {/* Ranked Polaroid Gallery */}
            <div className="flex flex-col gap-4">
              {rankedSlides.map((slide, idx) => {
                const award =
                  idx === 0
                    ? TOP_THREE_AWARDS[1]
                    : idx === 1
                      ? TOP_THREE_AWARDS[2]
                      : idx === 2
                        ? TOP_THREE_AWARDS[3]
                        : undefined;
                return (
                  <PolaroidCard
                    key={slide.slideId}
                    slide={slide}
                    award={award}
                    onToggleHeart={(id) => void handleToggleHeart(id)}
                    heartPending={heartPending}
                    compact
                  />
                );
              })}
            </div>

            {/* Sticky Play Again Trigger */}
            <div className="sticky bottom-3 z-20 pt-2">
              {isHost ? (
                <button
                  type="button"
                  onClick={() => {
                    playJoinChime();
                    void sendAction(room.code, { action: "play_again" });
                  }}
                  className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#FDE68A] bg-gradient-to-b from-[#16A34A] to-[#15803D] font-display text-lg font-bold text-[#FFFDF7] shadow-[0_12px_28px_rgba(0,0,0,0.5)] transition-all hover:brightness-110 active:scale-[0.98]"
                >
                  <RotateCcw className="h-5 w-5" />
                  <span>Play Again (Fresh Prompts!)</span>
                </button>
              ) : (
                <div className="flex h-12 items-center justify-center rounded-2xl border border-[#FDE68A]/40 bg-[#092A20]/95 text-xs font-extrabold text-[#FDE68A] shadow-xl">
                  Save your favorites above • Host can start another round!
                </div>
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
