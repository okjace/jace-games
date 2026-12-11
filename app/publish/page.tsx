import type { Metadata } from "next";
import { PublishPage } from "@/components/PublishPage";

export const metadata: Metadata = { title: "Publish a game", description: "Put your free game in the Jace Games Launcher's store." };

export default function Publish() {
  return <PublishPage />;
}
