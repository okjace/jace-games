import type { Metadata } from "next";
import { GameProfilePage } from "@/components/GameProfile";

export async function generateMetadata({ params }: PageProps<"/u/[username]">): Promise<Metadata> {
  const { username } = await params;
  return { title: `@${decodeURIComponent(username)}` };
}

export default async function UserPage({ params }: PageProps<"/u/[username]">) {
  const { username } = await params;
  return <GameProfilePage username={decodeURIComponent(username)} />;
}
