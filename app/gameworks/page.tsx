import type { Metadata } from "next";
import { GameworksHome } from "@/components/gameworks/Gameworks";

export const metadata: Metadata = { title: "Jace Gameworks", description: "Publish your free games to the Jace Games store and launcher." };
export default function Page() {
  return <GameworksHome />;
}
