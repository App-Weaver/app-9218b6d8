import { NextRequest, NextResponse } from "next/server";
import { getServerSession, getSessionUserIds } from "@/lib/auth/server";
import { GameError, getPlayerProfileName, setPlayerProfileName } from "@/lib/game-store";

export async function GET() {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ signedIn: false, displayName: null, email: null });
  }
  const userIds = getSessionUserIds(session);
  const customName = await getPlayerProfileName(userIds);
  return NextResponse.json({
    signedIn: true,
    userId: session.user.id,
    displayName: customName ?? session.user.name ?? "",
    email: session.user.email ?? null,
  });
}

export async function POST(request: NextRequest) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in to save a display name." }, { status: 401 });
  }
  try {
    const body = (await request.json()) as { displayName?: unknown };
    const raw = typeof body.displayName === "string" ? body.displayName : "";
    const saved = await setPlayerProfileName(session.user.id, raw);
    return NextResponse.json({ signedIn: true, displayName: saved });
  } catch (err) {
    if (err instanceof GameError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Could not save display name." }, { status: 500 });
  }
}
