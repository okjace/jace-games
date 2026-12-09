import { GamesHome } from "@/components/GamesHome";

/** Whether the launcher has a published release yet (checked at most every 5 minutes). */
async function launcherReleased(): Promise<boolean> {
  try {
    const res = await fetch("https://api.github.com/repos/okjace/jace-games-launcher/releases/latest", {
      headers: { Accept: "application/vnd.github+json" },
      next: { revalidate: 300 },
    });
    return res.ok;
  } catch {
    // GitHub unreachable: show the buttons (the release page explains itself).
    return true;
  }
}

export default async function Home() {
  return <GamesHome released={await launcherReleased()} />;
}
