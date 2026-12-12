import type { Metadata } from "next";
import Link from "next/link";
import { GAMES } from "@/lib/games";
import { CATALOG } from "@/lib/launcherCatalog";
import { storeGames } from "@/lib/storeGames";

export const metadata: Metadata = { title: "Search" };

type Hit = { href: string; name: string; line: string; icon?: string; image?: string | null; where: string };

/** Search the site: games you play here, and the store's games. */
export default async function Search({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = String((await searchParams).q ?? "").trim().slice(0, 80);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const fits = (text: string) => words.length > 0 && words.every((w) => text.toLowerCase().includes(w));
  const store = await storeGames().catch(() => []);
  const hits: Hit[] = !words.length ? [] : [
    ...GAMES.filter((g) => fits(`${g.name} ${g.description}`)).map((g) => ({ href: `/play/${g.id}`, name: g.name, line: g.description, icon: g.icon, where: "Play here" })),
    ...store.filter((g) => fits(`${g.name} ${g.tagline} ${g.description} ${g.genre} ${g.tags.join(" ")} ${g.studio?.name ?? g.by}`)).map((g) => ({ href: `/store/${g.id}`, name: g.name, line: g.tagline || g.description, image: g.image, where: "Store" })),
    ...CATALOG.filter((g) => fits(`${g.name} ${g.description} ${g.genre}`)).map((g) => ({ href: `/store/${g.id}`, name: g.name, line: g.description, image: g.image, where: "Store" })),
  ];
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 py-4">
      <form action="/search" className="flex gap-2">
        <input name="q" type="search" defaultValue={q} autoFocus placeholder="Search games" aria-label="Search games" className="min-w-0 flex-1 rounded-full border border-line bg-panel px-4 py-2 outline-none focus:border-accent" />
        <button className="rounded-full bg-accent px-5 py-2 font-semibold text-on-accent">Search</button>
      </form>
      {q && <p className="text-sm text-muted">{hits.length ? `${hits.length} result${hits.length === 1 ? "" : "s"} for “${q}”` : `Nothing found for “${q}”.`}</p>}
      <div className="flex flex-col gap-2">
        {hits.map((h) => (
          <Link key={h.href + h.where} href={h.href} className="flex items-center gap-3 rounded-2xl border border-line bg-panel p-3 hover:border-accent">
            {h.image ? <img src={h.image} alt="" className="h-12 w-20 shrink-0 rounded-lg object-cover" /> : <span className="flex h-12 w-20 shrink-0 items-center justify-center rounded-lg bg-accent/15 text-2xl">{h.icon ?? h.name[0]}</span>}
            <span className="min-w-0"><b>{h.name}</b> <span className="text-xs text-muted">· {h.where}</span><span className="line-clamp-1 block text-sm text-muted">{h.line}</span></span>
          </Link>
        ))}
      </div>
    </div>
  );
}
