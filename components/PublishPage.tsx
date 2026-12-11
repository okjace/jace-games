"use client";

import { useCallback, useEffect, useState } from "react";
import { useScores } from "@/components/ScoresProvider";
import { uploadPicture } from "@/components/pictureUpload";
import { signInHref } from "@/components/site/SiteHeader";

/** Publish free games to the Jace Games Launcher's store (they're reviewed first), and the owner's review list. */

type Question = { id: string; text: string; rating: string };
type MyGame = {
  id: string;
  name: string;
  description: string;
  genre: string;
  rating: string;
  image: string | null;
  homepage: string;
  web_url: string | null;
  downloads: Partial<Record<"windows" | "macos" | "linux", string>>;
  status: "pending" | "approved" | "rejected" | "removed";
  review_note: string;
  answers: Record<string, boolean>;
  by?: string;
};

const card = "rounded-3xl border border-line bg-panel p-5 shadow-[0_10px_30px_-18px_rgba(30,20,10,0.25)]";
const field = "h-10 w-full rounded-xl border border-line bg-background px-3 outline-none focus:border-accent";
const STATUS = { pending: "Waiting for review", approved: "In the store", rejected: "Needs changes", removed: "Taken down" } as const;
const RATING = { everyone: "Everyone", teen: "Teen", violent: "Violent", mature: "Mature" } as Record<string, string>;
const OS = [
  ["windows", "Windows"],
  ["macos", "Mac"],
  ["linux", "Linux"],
] as const;

type Form = { name: string; description: string; genre: string; homepage: string; web_url: string; downloads: Record<string, string>; answers: Record<string, boolean>; image: string | null; imageUrl: string | null; free: boolean };
const blank: Form = { name: "", description: "", genre: "Other", homepage: "", web_url: "", downloads: {}, answers: {}, image: null, imageUrl: null, free: false };

export function PublishPage() {
  const { user } = useScores();
  const [games, setGames] = useState<MyGame[] | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [genres, setGenres] = useState<string[]>([]);
  const [form, setForm] = useState<Form | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    const r = await fetch("/api/launcher/games", { cache: "no-store" }).catch(() => null);
    const d = await r?.json().catch(() => null);
    setGames(d?.games ?? []);
    setQuestions(d?.questions ?? []);
    setGenres(d?.genres ?? ["Other"]);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (user) void load();
  }, [user, load]);

  if (!user)
    return (
      <div className={`${card} mx-auto flex max-w-lg flex-col items-center gap-3 py-10 text-center`}>
        <h1 className="font-display text-3xl font-extrabold">Publish your game</h1>
        <p className="text-muted">Put your free game in the Jace Games Launcher&apos;s store. Sign in with Jace to start.</p>
        <a href={signInHref("/publish")} className="inline-flex h-11 items-center rounded-full bg-accent px-6 font-semibold text-on-accent">
          Sign in with Jace
        </a>
      </div>
    );

  const set = (patch: Partial<Form>) => form && setForm({ ...form, ...patch });
  const start = (g?: MyGame) => {
    setMsg(null);
    setEditing(g?.id ?? null);
    setForm(
      g
        ? { name: g.name, description: g.description, genre: g.genre, homepage: g.homepage === g.web_url ? "" : g.homepage, web_url: g.web_url ?? "", downloads: { ...g.downloads }, answers: { ...g.answers }, image: null, imageUrl: g.image, free: true }
        : { ...blank },
    );
  };
  const submit = async () => {
    if (!form) return;
    setBusy(true);
    setMsg(null);
    const body = { name: form.name, description: form.description, genre: form.genre, homepage: form.homepage, web_url: form.web_url, downloads: form.downloads, answers: form.answers, free: form.free, ...(form.image ? { image: form.image } : form.imageUrl ? { image: form.imageUrl.replace(/^\/api\/live\/media\//, "") } : {}) };
    const r = await fetch(editing ? `/api/launcher/games/${editing}` : "/api/launcher/games", { method: editing ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    const d = await r?.json().catch(() => null);
    setBusy(false);
    if (!r?.ok) return setMsg({ ok: false, text: d?.error ?? "Couldn't send it. Try again." });
    setForm(null);
    setEditing(null);
    setMsg({ ok: true, text: "Sent! It'll show up in the store once it's approved. You'll get an email." });
    void load();
  };
  const remove = async (g: MyGame) => {
    if (!confirm(`Take ${g.name} out of the store for good?`)) return;
    await fetch(`/api/launcher/games/${g.id}`, { method: "DELETE" }).catch(() => null);
    void load();
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl font-extrabold tracking-tight">Publish a game</h1>
          <p className="max-w-2xl text-muted">Put your game in the Jace Games Launcher&apos;s store. Every game there is free. New games and changes are checked before they appear.</p>
        </div>
        {!form && (
          <button type="button" onClick={() => start()} className="h-11 rounded-full bg-accent px-6 font-semibold text-on-accent">
            Publish a new game
          </button>
        )}
      </div>
      {msg && <p className={`text-sm font-semibold ${msg.ok ? "text-accent" : "text-danger"}`}>{msg.text}</p>}

      {form && (
        <section className={`${card} flex flex-col gap-4`}>
          <h2 className="font-display text-2xl font-bold">{editing ? "Change your game" : "Your game"}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm font-semibold">
              Name
              <input value={form.name} maxLength={60} onChange={(e) => set({ name: e.target.value })} className={field} />
            </label>
            <label className="flex flex-col gap-1 text-sm font-semibold">
              Genre
              <select value={form.genre} onChange={(e) => set({ genre: e.target.value })} className={field}>
                {genres.map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </select>
            </label>
          </div>
          <label className="flex flex-col gap-1 text-sm font-semibold">
            Description <span className="font-normal text-muted">{form.description.length}/500</span>
            <textarea value={form.description} maxLength={500} rows={3} onChange={(e) => set({ description: e.target.value })} className="rounded-xl border border-line bg-background px-3 py-2 outline-none focus:border-accent" />
          </label>
          <div className="flex flex-wrap items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {form.imageUrl && <img src={form.imageUrl} alt="" className="h-20 rounded-xl object-cover" />}
            <label className="cursor-pointer rounded-full border border-line px-4 py-2 text-sm font-semibold hover:bg-accent/10">
              {form.imageUrl ? "Change picture" : "Add a picture"} <span className="font-normal text-muted">(wide, like 460×215)</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/gif,image/webp"
                hidden
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const r = await uploadPicture(f);
                  if ("error" in r) return setMsg({ ok: false, text: r.error });
                  set({ image: r.path, imageUrl: `/api/live/media/${r.path}` });
                }}
              />
            </label>
          </div>
          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm font-semibold">Where to get it (https links; at least one)</legend>
            {OS.map(([k, label]) => (
              <label key={k} className="flex items-center gap-2 text-sm">
                <span className="w-20 text-muted">{label}</span>
                <input value={form.downloads[k] ?? ""} placeholder="https://… download link" onChange={(e) => set({ downloads: { ...form.downloads, [k]: e.target.value } })} className={field} />
              </label>
            ))}
            <label className="flex items-center gap-2 text-sm">
              <span className="w-20 text-muted">Browser</span>
              <input value={form.web_url} placeholder="https://… play in the browser (optional)" onChange={(e) => set({ web_url: e.target.value })} className={field} />
            </label>
            <label className="flex items-center gap-2 text-sm">
              <span className="w-20 text-muted">Website</span>
              <input value={form.homepage} placeholder="https://… (optional)" onChange={(e) => set({ homepage: e.target.value })} className={field} />
            </label>
          </fieldset>
          <fieldset className="flex flex-col gap-1.5">
            <legend className="text-sm font-semibold">Does your game have any of these? (sets its rating)</legend>
            {questions.map((q) => (
              <label key={q.id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={!!form.answers[q.id]} onChange={(e) => set({ answers: { ...form.answers, [q.id]: e.target.checked } })} className="h-4 w-4 accent-[var(--accent)]" />
                {q.text}
              </label>
            ))}
            <p className="text-xs text-muted">Answer honestly. The launcher&apos;s content filter uses this, and a reviewer checks it.</p>
          </fieldset>
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" checked={form.free} onChange={(e) => set({ free: e.target.checked })} className="h-4 w-4 accent-[var(--accent)]" />
            My game is free to download and play, and I have the right to publish it.
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={() => void submit()} className="h-10 rounded-full bg-accent px-6 font-semibold text-on-accent disabled:opacity-50">
              {busy ? "Sending…" : editing ? "Send changes for review" : "Send for review"}
            </button>
            <button type="button" onClick={() => setForm(null)} className="h-10 rounded-full px-4 font-semibold text-muted hover:bg-foreground/[.05]">
              Cancel
            </button>
          </div>
        </section>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-2xl font-bold">Your games</h2>
        {games === null ? (
          <div className="h-24 animate-pulse rounded-3xl bg-foreground/[.04]" />
        ) : games.length === 0 ? (
          <p className="text-muted">You haven&apos;t published anything yet.</p>
        ) : (
          games.map((g) => (
            <div key={g.id} className={`${card} flex flex-wrap items-center gap-4`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {g.image ? <img src={g.image} alt="" className="h-16 w-32 rounded-xl object-cover" /> : <div className="h-16 w-32 rounded-xl bg-foreground/[.06]" />}
              <div className="min-w-0 flex-1">
                <b>{g.name}</b>
                <p className="text-sm text-muted">
                  {g.genre} · {RATING[g.rating] ?? g.rating} · <span className={g.status === "approved" ? "font-semibold text-accent" : g.status === "rejected" ? "font-semibold text-danger" : ""}>{STATUS[g.status]}</span>
                </p>
                {g.review_note && <p className="text-sm">Reviewer: {g.review_note}</p>}
              </div>
              {g.status !== "removed" && (
                <button type="button" onClick={() => start(g)} className="rounded-full border border-line px-4 py-2 text-sm font-semibold hover:bg-accent/10">
                  Change
                </button>
              )}
              <button type="button" onClick={() => void remove(g)} className="rounded-full px-3 py-2 text-sm text-muted hover:bg-foreground/[.05]">
                Delete
              </button>
            </div>
          ))
        )}
      </section>
    </div>
  );
}

/** The site owner's review list. */
export function ReviewPage() {
  const [data, setData] = useState<{ pending: MyGame[]; approved: MyGame[] } | null | "no">(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [ratings, setRatings] = useState<Record<string, string>>({});
  const load = useCallback(async () => {
    const r = await fetch("/api/launcher/review", { cache: "no-store" }).catch(() => null);
    setData(r?.ok ? await r.json() : "no");
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);
  if (data === null) return <div className="h-40 animate-pulse rounded-3xl bg-foreground/[.04]" />;
  if (data === "no") return <p className={card}>Only the site owner can review games.</p>;
  const decide = async (g: MyGame, decision: "approve" | "reject" | "remove") => {
    await fetch("/api/launcher/review", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: g.id, decision, note: notes[g.id] ?? "", rating: ratings[g.id] ?? g.rating }) }).catch(() => null);
    void load();
  };
  const row = (g: MyGame, approved: boolean) => (
    <div key={g.id} className={`${card} flex flex-col gap-2`}>
      <div className="flex flex-wrap items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {g.image && <img src={g.image} alt="" className="h-16 w-32 rounded-xl object-cover" />}
        <div className="min-w-0 flex-1">
          <b>{g.name}</b> <span className="text-sm text-muted">by {g.by} · {g.genre}</span>
          <p className="text-sm">{g.description}</p>
        </div>
      </div>
      <p className="text-xs text-muted">
        Links: {[...Object.entries(g.downloads).map(([k, v]) => `${k}: ${v}`), g.web_url ? `browser: ${g.web_url}` : "", g.homepage ? `website: ${g.homepage}` : ""].filter(Boolean).join(" · ")}
      </p>
      <p className="text-xs text-muted">They said it has: {Object.entries(g.answers).filter(([, v]) => v).map(([k]) => k).join(", ") || "none of the content questions"}</p>
      <div className="flex flex-wrap items-center gap-2">
        <select value={ratings[g.id] ?? g.rating} onChange={(e) => setRatings({ ...ratings, [g.id]: e.target.value })} className="h-9 rounded-full border border-line bg-background px-3 text-sm">
          {Object.entries(RATING).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <input value={notes[g.id] ?? ""} onChange={(e) => setNotes({ ...notes, [g.id]: e.target.value })} placeholder="Note for the maker (optional)" className="h-9 min-w-48 flex-1 rounded-full border border-line bg-background px-3 text-sm" />
        {!approved && (
          <button type="button" onClick={() => void decide(g, "approve")} className="h-9 rounded-full bg-accent px-4 text-sm font-semibold text-on-accent">
            Approve
          </button>
        )}
        {!approved && (
          <button type="button" onClick={() => void decide(g, "reject")} className="h-9 rounded-full border border-line px-4 text-sm font-semibold">
            Needs changes
          </button>
        )}
        {approved && (
          <button type="button" onClick={() => void decide(g, "remove")} className="h-9 rounded-full border border-danger/50 px-4 text-sm font-semibold text-danger">
            Take down
          </button>
        )}
      </div>
    </div>
  );
  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-4xl font-extrabold tracking-tight">Review games</h1>
      <section className="flex flex-col gap-3">
        <h2 className="font-display text-2xl font-bold">Waiting ({data.pending.length})</h2>
        {data.pending.length ? data.pending.map((g) => row(g, false)) : <p className="text-muted">Nothing to review.</p>}
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="font-display text-2xl font-bold">In the store ({data.approved.length})</h2>
        {data.approved.map((g) => row(g, true))}
      </section>
    </div>
  );
}
