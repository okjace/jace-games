"use client";

import { useEffect, useState } from "react";
import type { SetSummary } from "@/lib/live/types";
import { SetGrid } from "./LiveHome";
import Link from "next/link";
import { card, input, secondary } from "./ui";

const TAGS = ["science", "math", "history", "geography", "english", "music", "movies", "games", "sports", "trivia", "minecraft", "fun"];

/** Public sets from everyone on Jace: search, filter by tag, popular or new. */
export function Discover() {
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [tag, setTag] = useState<string | null>(null);
  const [sort, setSort] = useState<"popular" | "new">("popular");
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [page, setPage] = useState(0);
  const [sets, setSets] = useState<SetSummary[] | null>(null);
  const [more, setMore] = useState(false);

  // Search a moment after typing stops.
  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    let cancelled = false;
    const sp = new URLSearchParams({ sort, page: String(page) });
    if (query) sp.set("q", query);
    if (tag) sp.set("tag", tag);
    if (verifiedOnly) sp.set("verified", "1");
    fetch(`/api/live/discover?${sp}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return;
        const list: SetSummary[] = d.sets ?? [];
        setSets((cur) => (page === 0 ? list : [...(cur ?? []), ...list]));
        setMore(list.length === 24);
      })
      .catch(() => !cancelled && setSets((cur) => cur ?? []));
    return () => {
      cancelled = true;
    };
  }, [query, tag, sort, verifiedOnly, page]);

  const reset = (fn: () => void) => {
    fn();
    setPage(0);
    setSets(null);
  };

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-display text-3xl font-extrabold tracking-tight">🔎 discover</h1>
        <p className="mt-1 text-muted">question sets made by people on Jace. pick one and host it, its that ez.</p>
      </div>
      <Link href="/live/games" className={`${card} flex items-center gap-3 hover:border-accent/50`}>
        <span className="text-3xl">🌍</span>
        <span className="flex-1">
          <span className="block font-semibold">Join a live game</span>
          <span className="block text-sm text-muted">See games people are hosting right now and jump in.</span>
        </span>
        <span className="text-muted">→</span>
      </Link>
      <div className="flex flex-col gap-3 sm:flex-row">
        <input value={q} onChange={(e) => reset(() => setQ(e.target.value))} placeholder="Search sets" aria-label="Search sets" className={input} />
        <button
          type="button"
          aria-pressed={verifiedOnly}
          onClick={() => reset(() => setVerifiedOnly((v) => !v))}
          title="Only sets checked by the Jace Live team"
          className={`h-11 shrink-0 rounded-full border px-4 text-sm font-semibold ${verifiedOnly ? "border-sky-500 bg-sky-500/15 text-sky-600 dark:text-sky-400" : "border-line text-muted hover:text-foreground"}`}
        >
          ✓ Verified
        </button>
        <div className="inline-flex shrink-0 rounded-full border border-line p-1 text-sm" role="group" aria-label="Sort">
          {(["popular", "new"] as const).map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={sort === s}
              onClick={() => reset(() => setSort(s))}
              className={`rounded-full px-4 py-1.5 font-medium capitalize ${sort === s ? "bg-foreground/[.08]" : "text-muted hover:text-foreground"}`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {TAGS.map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={tag === t}
            onClick={() => reset(() => setTag(tag === t ? null : t))}
            className={`rounded-full border px-3 py-1 text-sm ${tag === t ? "border-accent bg-accent text-on-accent" : "border-line bg-panel text-muted hover:text-foreground"}`}
          >
            #{t}
          </button>
        ))}
      </div>
      {sets === null ? (
        <div className="h-40 animate-pulse rounded-2xl bg-foreground/[.04]" />
      ) : sets.length === 0 ? (
        <p className="py-10 text-center text-muted">No sets found. Try another search, or make the first one!</p>
      ) : (
        <SetGrid sets={sets} />
      )}
      {more && (
        <button type="button" onClick={() => setPage((p) => p + 1)} className={`${secondary} self-center`}>
          Load more
        </button>
      )}
    </div>
  );
}
