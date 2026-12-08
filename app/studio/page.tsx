import type { Metadata } from "next";
import { StudioHome } from "@/components/studio/StudioHome";

export const metadata: Metadata = { title: "game studio 🧩", description: "Make your own games with code or blocks and share them." };

export default function StudioPage() {
  return <StudioHome />;
}
