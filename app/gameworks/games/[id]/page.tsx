import type { Metadata } from "next";
import { GameEditor } from "@/components/gameworks/Gameworks";

export const metadata: Metadata = { title: "Edit game · Jace Gameworks" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <GameEditor id={(await params).id} />;
}
