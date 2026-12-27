import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/server";
import { createRoom, GameError } from "@/lib/game-store";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      playerId?: unknown;
      name?: unknown;
      avatarId?: unknown;
    };
    const playerId = typeof body.playerId === "string" ? body.playerId.trim() : "";
    const name = typeof body.name === "string" ? body.name : "";
    const avatarId = typeof body.avatarId === "string" ? body.avatarId : "";

    if (!playerId || playerId.length > 80) {
      return NextResponse.json({ error: "Invalid player ID." }, { status: 400 });
    }

    const session = await getServerSession().catch(() => null);
    const snapshot = await createRoom({
      playerId,
      userId: session?.user.id ?? null,
      name,
      avatarId,
    });

    return NextResponse.json({ room: snapshot }, { status: 201 });
  } catch (err) {
    if (err instanceof GameError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[api/rooms] POST failed:", err);
    return NextResponse.json({ error: "Could not create room." }, { status: 500 });
  }
}
