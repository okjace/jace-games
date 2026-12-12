import type { Metadata } from "next";
import { GameworksReview } from "@/components/gameworks/Gameworks";

export const metadata: Metadata = { title: "Review · Jace Gameworks" };
export default function Page() {
  return <GameworksReview />;
}
