import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/server";
import {
  forceAdvanceTurn,
  GameError,
  joinRoom,
  kickPlayerFromLobby,
  navigateReveal,
  playAgain,
  startGame,
  submitTurnEntry,
  toggleSlideHeart,
  updateRoomSettings,
} from "@/lib/game-store";
import type { TimerSpeed } from "@/lib/game-types";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ code: string }> },
) {
  try {
    const { code } = await context.params;
    const body = (await request.json()) as Record<string, unknown>;
    const action = typeof body.action === "string" ? body.action : "";
    const playerId = typeof body.playerId === "string" ? body.playerId.trim() : "";

    if (!playerId || playerId.length > 80) {
      return NextResponse.json({ error: "Invalid player ID." }, { status: 400 });
    }

    switch (action) {
      case "join": {
        const session = await getServerSession().catch(() => null);
        const room = await joinRoom({
          code,
          playerId,
          userId: session?.user.id ?? null,
          name: typeof body.name === "string" ? body.name : "",
          avatarId: typeof body.avatarId === "string" ? body.avatarId : "",
        });
        return NextResponse.json({ room });
      }
      case "settings": {
        const room = await updateRoomSettings({
          code,
          hostPlayerId: playerId,
          timerSpeed:
            body.timerSpeed === "fast" ||
            body.timerSpeed === "normal" ||
            body.timerSpeed === "relaxed"
              ? (body.timerSpeed as TimerSpeed)
              : undefined,
          isLocked: typeof body.isLocked === "boolean" ? body.isLocked : undefined,
        });
        return NextResponse.json({ room });
      }
      case "kick": {
        const targetPlayerId =
          typeof body.targetPlayerId === "string" ? body.targetPlayerId.trim() : "";
        const room = await kickPlayerFromLobby({
          code,
          hostPlayerId: playerId,
          targetPlayerId,
        });
        return NextResponse.json({ room });
      }
      case "start": {
        const room = await startGame({ code, hostPlayerId: playerId });
        return NextResponse.json({ room });
      }
      case "submit": {
        const turnIndex = typeof body.turnIndex === "number" ? body.turnIndex : -1;
        const content = typeof body.content === "string" ? body.content : "";
        const isAutoSubmitted = Boolean(body.isAutoSubmitted);
        const room = await submitTurnEntry({
          code,
          playerId,
          turnIndex,
          content,
          isAutoSubmitted,
        });
        return NextResponse.json({ room });
      }
      case "force_advance": {
        const room = await forceAdvanceTurn({ code, hostPlayerId: playerId });
        return NextResponse.json({ room });
      }
      case "reveal_nav": {
        const navAction =
          body.navAction === "next" || body.navAction === "prev" || body.navAction === "finish"
            ? body.navAction
            : "next";
        const room = await navigateReveal({ code, hostPlayerId: playerId, action: navAction });
        return NextResponse.json({ room });
      }
      case "heart": {
        const slideId = typeof body.slideId === "string" ? body.slideId : "";
        const room = await toggleSlideHeart({ code, playerId, slideId });
        return NextResponse.json({ room });
      }
      case "play_again": {
        const room = await playAgain({ code, hostPlayerId: playerId });
        return NextResponse.json({ room });
      }
      default:
        return NextResponse.json({ error: "Unknown action." }, { status: 400 });
    }
  } catch (err) {
    if (err instanceof GameError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[api/rooms/[code]/action] POST failed:", err);
    return NextResponse.json({ error: "Action failed. Please try again." }, { status: 500 });
  }
}
