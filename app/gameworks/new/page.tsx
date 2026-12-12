import type { Metadata } from "next";
import { GameEditor } from "@/components/gameworks/Gameworks";

export const metadata: Metadata = { title: "Publish a game · Jace Gameworks" };
export default function Page() {
  return <GameEditor />;
}
