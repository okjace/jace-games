import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { launcherGameStore } from "@/lib/db/launcherGames";
import { studioBySlug, studioMembers } from "@/lib/gameworks";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const s = await studioBySlug((await params).slug);
  return { title: s ? `${s.name} · Jace Gameworks` : "Studio" };
}

/** A studio's public page: who's in it and its games in the store. */
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const s = await studioBySlug((await params).slug);
  if (!s) notFound();
  const [people, games] = await Promise.all([studioMembers(s.id), launcherGameStore().byStudio(s.id)]);
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-10">
      <div className="flex items-center gap-4">
        {s.logo ? <img src={s.logo.url} alt="" className="h-20 w-20 rounded-2xl object-cover" /> : <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-accent text-3xl font-bold text-on-accent">{s.name[0]}</div>}
        <div>
          <h1 className="font-display text-4xl font-extrabold">{s.name}</h1>
          {s.website && <a className="text-sm text-accent" href={s.website} rel="noreferrer nofollow">{s.website}</a>}
        </div>
      </div>
      {s.about && <p className="whitespace-pre-wrap text-muted">{s.about}</p>}
      <section>
        <h2 className="mb-3 text-xl font-bold">Games</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {games.filter((g) => g.status === "approved").map((g) => (
            <a key={g.id} href={`https://game.jace.company/store/${g.id}`} className="rounded-3xl border border-line bg-panel p-4 hover:border-accent">
              {g.image_path && <img src={`https://game.jace.company/api/live/media/${g.image_path}`} alt="" className="mb-2 aspect-video w-full rounded-xl object-cover" />}
              <b>{g.name}</b>
              <p className="text-sm text-muted">{g.tagline || g.description}</p>
            </a>
          ))}
        </div>
      </section>
      <section>
        <h2 className="mb-2 text-xl font-bold">People</h2>
        <p className="text-sm">{people.map((p) => `@${p.username}${p.role !== "member" ? ` (${p.role})` : ""}`).join(" · ")}</p>
      </section>
    </main>
  );
}
