import type { Metadata } from "next";
import Link from "next/link";
import { CATALOG } from "@/lib/launcherCatalog";
import { storeGames } from "@/lib/storeGames";

export const metadata: Metadata = { title: "Store", description: "Free games for the Jace Games Launcher." };
export const revalidate = 300;
const RATING: Record<string, string> = { everyone: "Everyone", teen: "Teen", violent: "Violent", mature: "Mature" };

/** The Jace Games store on the web: everything is free. */
export default async function Store() {
  const published = await storeGames();
  const all = [
    ...published.map((g) => ({ id: g.id, name: g.name, line: g.tagline || g.description, image: g.image, genre: g.genre, rating: g.rating, href: `/store/${g.id}` })),
    ...CATALOG.map((g) => ({ id: g.id, name: g.name, line: g.description, image: g.image, genre: g.genre, rating: g.rating, href: `/store/${g.id}` })),
  ];
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-10">
      <div>
        <h1 className="font-display text-4xl font-extrabold tracking-tight">Store</h1>
        <p className="text-muted">Every game here is free. Get them in the Jace Games Launcher, or download them here. Made a game? <a className="font-semibold text-accent" href="https://gameworks.jace.company">Publish it on Gameworks</a>.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {all.map((g) => (
          <Link key={g.id} href={g.href} className="flex flex-col overflow-hidden rounded-3xl border border-line bg-panel hover:border-accent">
            {g.image ? <img src={g.image} alt="" className="aspect-video w-full object-cover" /> : <div className="flex aspect-video items-center justify-center bg-accent/15 text-4xl font-bold">{g.name[0]}</div>}
            <div className="flex flex-col gap-1 p-4">
              <b>{g.name}</b>
              <p className="line-clamp-2 text-sm text-muted">{g.line}</p>
              <p className="text-xs text-muted">{g.genre} · {RATING[g.rating] ?? g.rating} · Free</p>
            </div>
          </Link>
        ))}
      </div>
    </main>
  );
}
