"use client";
import Link from "next/link";
import { useState } from "react";

type Item = { id: string; name: string; line: string; image: string | null; genre: string; rating: string; href: string; tags?: string[]; by?: string };
const RATING: Record<string, string> = { everyone: "Everyone", teen: "Teen", violent: "Violent", mature: "Mature" };

/** The store's games with a search box and a genre filter. */
export function StoreGrid({ games }: { games: Item[] }) {
  const [q, setQ] = useState("");
  const [genre, setGenre] = useState("");
  const genres = [...new Set(games.map((g) => g.genre))].sort();
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = games.filter((g) => {
    if (genre && g.genre !== genre) return false;
    const text = `${g.name} ${g.line} ${g.genre} ${g.by ?? ""} ${(g.tags ?? []).join(" ")}`.toLowerCase();
    return words.every((w) => text.includes(w));
  });
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search games" aria-label="Search games" className="min-w-0 flex-1 rounded-full border border-line bg-panel px-4 py-2 outline-none focus:border-accent" />
        <select value={genre} onChange={(e) => setGenre(e.target.value)} aria-label="Genre" className="rounded-full border border-line bg-panel px-4 py-2">
          <option value="">All genres</option>
          {genres.map((x) => <option key={x}>{x}</option>)}
        </select>
      </div>
      {shown.length === 0 && <p className="text-muted">No games match that.</p>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((g) => (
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
    </>
  );
}
