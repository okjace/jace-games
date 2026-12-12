import type { Metadata } from "next";
import { StoreGrid } from "@/components/store/StoreGrid";
import { CATALOG } from "@/lib/launcherCatalog";
import { storeGames } from "@/lib/storeGames";

export const metadata: Metadata = { title: "Store", description: "Free games for the Jace Games Launcher." };
export const revalidate = 300;

/** The Jace Games store on the web: everything is free. */
export default async function Store() {
  const published = await storeGames();
  const all = [
    ...published.map((g) => ({ id: g.id, name: g.name, line: g.tagline || g.description, image: g.image, genre: g.genre, rating: g.rating, href: `/store/${g.id}`, tags: g.tags, by: g.studio?.name ?? g.by })),
    ...CATALOG.map((g) => ({ id: g.id, name: g.name, line: g.description, image: g.image, genre: g.genre, rating: g.rating, href: `/store/${g.id}` })),
  ];
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-10">
      <div>
        <h1 className="font-display text-4xl font-extrabold tracking-tight">Store</h1>
        <p className="text-muted">Every game here is free. Get them in the Jace Games Launcher, or download them here. Made a game? <a className="font-semibold text-accent" href="https://gameworks.jace.company">Publish it on Gameworks</a>.</p>
      </div>
      <StoreGrid games={all} />
    </main>
  );
}
