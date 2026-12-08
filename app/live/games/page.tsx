import type { Metadata } from "next";
import { LiveGames } from "@/components/live/LiveGames";

export const metadata: Metadata = { title: "games happenin right now 🌍", description: "Live quiz games people are hosting right now. Join one." };

export default function LiveGamesPage() {
  return <LiveGames />;
}
