import { NextRequest, NextResponse } from "next/server";
import { GameError, getRoomSnapshot } from "@/lib/game-store";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ code: string }> },
) {
  try {
    const { code } = await context.params;
    const playerId = request.nextUrl.searchParams.get("playerId");
    const snapshot = await getRoomSnapshot(code, playerId);
    return NextResponse.json(
      { room: snapshot },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    if (err instanceof GameError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Could not load room." }, { status: 500 });
  }
}
