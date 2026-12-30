import type { ReactNode } from "react";
import { RoomSceneProvider } from "@/components/room-scene";

export default function LampToolsLayout({ children }: { children: ReactNode }) {
  return <RoomSceneProvider>{children}</RoomSceneProvider>;
}
