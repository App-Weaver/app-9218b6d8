import { TinselSketchApp } from "@/components/tinsel-sketch-app";

export default async function RoomPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  return <TinselSketchApp initialRoomCode={code} />;
}
