"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useScores } from "@/components/ScoresProvider";
import { uploadPicture } from "@/components/pictureUpload";

/** Jace Games profiles: the public page (/u/<username>) and the editor (on /profile). */

export type Profile = {
  username: string;
  displayName: string;
  bio: string;
  pronouns: string;
  website: string;
  links: { label: string; url: string }[];
  avatar: string | null;
  banner: string | null;
  accent: string;
  public: boolean;
  joined: string;
};
type PublishedGame = { id: string; name: string; description: string; genre: string; image: string | null; homepage: string };

const card = "rounded-3xl border border-line bg-panel shadow-[0_10px_30px_-18px_rgba(30,20,10,0.25)]";
const host = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

function Avatar({ p, size }: { p: Pick<Profile, "avatar" | "displayName" | "accent">; size: number }) {
  return p.avatar ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={p.avatar} alt="" width={size} height={size} className="shrink-0 rounded-full border-4 border-panel object-cover" style={{ width: size, height: size }} />
  ) : (
    <span className="flex shrink-0 items-center justify-center rounded-full border-4 border-panel font-display text-3xl font-extrabold text-white" style={{ width: size, height: size, background: p.accent || "var(--accent)" }}>
      {p.displayName[0]?.toUpperCase() ?? "?"}
    </span>
  );
}

function Banner({ p }: { p: Pick<Profile, "banner" | "accent"> }) {
  return p.banner ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={p.banner} alt="" className="h-40 w-full rounded-t-3xl object-cover sm:h-52" />
  ) : (
    <div className="h-40 w-full rounded-t-3xl sm:h-52" style={{ background: `linear-gradient(135deg, ${p.accent || "var(--accent)"}, color-mix(in srgb, ${p.accent || "var(--accent)"} 40%, #111317))` }} />
  );
}

/** The public profile page. */
export function GameProfilePage({ username }: { username: string }) {
  const { user } = useScores();
  const [data, setData] = useState<{ profile: Profile; games: PublishedGame[] } | null | "missing">(null);
  useEffect(() => {
    fetch(`/api/profiles/${encodeURIComponent(username)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setData(d?.profile ? d : "missing"))
      .catch(() => setData("missing"));
  }, [username]);
  if (data === null) return <div className="h-80 animate-pulse rounded-3xl bg-foreground/[.04]" />;
  if (data === "missing")
    return (
      <div className={`${card} mx-auto flex max-w-md flex-col items-center gap-2 p-10 text-center`}>
        <p className="text-5xl">🔒</p>
        <p className="font-display text-2xl font-extrabold">This profile is private</p>
        <p className="text-sm text-muted">Or it doesn&apos;t exist.</p>
        <Link href="/people" className="text-sm font-semibold text-accent hover:underline">
          Find people
        </Link>
      </div>
    );
  const { profile: p, games } = data;
  const mine = !!user && user.username.toLowerCase() === p.username.toLowerCase();
  return (
    <div className="flex flex-col gap-6">
      <section className={card}>
        <Banner p={p} />
        <div className="flex flex-wrap items-end gap-4 px-6 pb-6">
          <div className="-mt-14">
            <Avatar p={p} size={112} />
          </div>
          <div className="min-w-0 flex-1 pt-3">
            <h1 className="font-display text-3xl font-extrabold tracking-tight">{p.displayName}</h1>
            <p className="text-sm text-muted">
              @{p.username}
              {p.pronouns ? ` · ${p.pronouns}` : ""} · joined {new Date(p.joined).toLocaleDateString(undefined, { month: "long", year: "numeric" })}
            </p>
          </div>
          {mine && (
            <Link href="/profile" className="rounded-full border border-line px-4 py-2 text-sm font-semibold hover:bg-accent/10">
              Edit profile
            </Link>
          )}
        </div>
        {(p.bio || p.website || p.links.length > 0) && (
          <div className="flex flex-col gap-3 border-t border-line px-6 py-5">
            {p.bio && <p className="whitespace-pre-line">{p.bio}</p>}
            <div className="flex flex-wrap gap-2">
              {p.website && (
                <a href={p.website} rel="nofollow noopener" target="_blank" className="rounded-full border border-line px-3 py-1.5 text-sm font-semibold hover:bg-accent/10">
                  🌐 {host(p.website)}
                </a>
              )}
              {p.links.map((l) => (
                <a key={l.url} href={l.url} rel="nofollow noopener" target="_blank" className="rounded-full border border-line px-3 py-1.5 text-sm hover:bg-accent/10">
                  🔗 {l.label}
                </a>
              ))}
            </div>
          </div>
        )}
      </section>
      {games.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="font-display text-2xl font-extrabold">Games by {p.displayName}</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {games.map((g) => (
              <li key={g.id} className={`${card} overflow-hidden transition-colors hover:border-accent`}>
                <Link href={`/store/${g.id}`} className="flex flex-col gap-1">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {g.image && <img src={g.image} alt="" className="aspect-[460/215] w-full object-cover" />}
                <div className="flex flex-col gap-1 p-4">
                  <b>{g.name}</b>
                  <span className="text-xs text-muted">{g.genre} · in the store</span>
                  <p className="line-clamp-2 text-sm text-muted">{g.description}</p>
                </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

const ACCENTS = ["", "#1f9d5a", "#1d8fd0", "#6d4fd6", "#d63384", "#d9580d", "#c8262a", "#b8860b", "#0b8fa8"];

/** The editor on /profile. */
export function GameProfileEditor() {
  const { user } = useScores();
  const [p, setP] = useState<Profile | null>(null);
  const [saved, setSaved] = useState<Profile | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => {
    if (!user) return;
    fetch("/api/profiles/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        setP(d.profile ?? null);
        setSaved(d.profile ?? null);
      })
      .catch(() => {});
  }, [user]);
  if (!user || !p) return null;

  const set = (patch: Partial<Profile>) => setP({ ...p, ...patch });
  const save = async (extra: Record<string, unknown> = {}) => {
    setBusy("save");
    setMsg(null);
    const res = await fetch("/api/profiles/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: p.username, displayName: p.displayName, bio: p.bio, pronouns: p.pronouns, website: p.website, links: p.links.filter((l) => l.url.trim()), accent: p.accent, public: p.public, ...extra }),
    }).catch(() => null);
    const d = await res?.json().catch(() => null);
    setBusy(null);
    if (!res?.ok || !d?.profile) return setMsg({ ok: false, text: d?.error ?? "Couldn't save. Try again." });
    setP(d.profile);
    setSaved(d.profile);
    setMsg({ ok: true, text: "Saved." });
  };
  const upload = async (which: "avatar" | "banner", file: File | undefined) => {
    if (!file) return;
    setBusy(which);
    setMsg(null);
    const r = await uploadPicture(file);
    if ("error" in r) {
      setBusy(null);
      return setMsg({ ok: false, text: r.error });
    }
    await save({ [which]: r.path });
  };
  const field = "h-10 w-full rounded-xl border border-line bg-background px-3 outline-none focus:border-accent";
  const dirty = JSON.stringify(p) !== JSON.stringify(saved);

  return (
    <section className={card}>
      <Banner p={p} />
      <div className="flex flex-col gap-5 p-6">
        <div className="-mt-20 flex flex-wrap items-end gap-3">
          <Avatar p={p} size={104} />
          <label className="cursor-pointer rounded-full border border-line bg-panel px-3 py-1.5 text-sm font-semibold hover:bg-accent/10">
            {busy === "avatar" ? "Uploading…" : "Change picture"}
            <input type="file" accept="image/png,image/jpeg,image/gif,image/webp" hidden onChange={(e) => void upload("avatar", e.target.files?.[0])} />
          </label>
          <label className="cursor-pointer rounded-full border border-line bg-panel px-3 py-1.5 text-sm font-semibold hover:bg-accent/10">
            {busy === "banner" ? "Uploading…" : "Change banner"}
            <input type="file" accept="image/png,image/jpeg,image/gif,image/webp" hidden onChange={(e) => void upload("banner", e.target.files?.[0])} />
          </label>
          {(p.avatar || p.banner) && (
            <button type="button" onClick={() => void save({ avatar: null, banner: null })} className="rounded-full px-3 py-1.5 text-sm text-muted hover:bg-foreground/[.05]">
              Remove pictures
            </button>
          )}
          <Link href={`/u/${p.username}`} className="ml-auto text-sm font-semibold text-accent hover:underline">
            View profile
          </Link>
        </div>
        <h2 className="font-display text-xl font-bold">Your Jace Games profile</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm font-semibold">
            Display name
            <input value={p.displayName} maxLength={32} onChange={(e) => set({ displayName: e.target.value })} className={field} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">
            Username
            <span className="flex items-center gap-1">
              <span className="text-muted">@</span>
              <input value={p.username} maxLength={20} onChange={(e) => set({ username: e.target.value.toLowerCase().replace(/[^a-z0-9_.]/g, "") })} className={field} />
            </span>
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">
            Pronouns
            <input value={p.pronouns} maxLength={24} placeholder="Optional" onChange={(e) => set({ pronouns: e.target.value })} className={field} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">
            Website
            <input value={p.website} placeholder="https://…" onChange={(e) => set({ website: e.target.value })} className={field} />
          </label>
        </div>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Bio <span className="font-normal text-muted">{p.bio.length}/300</span>
          <textarea value={p.bio} maxLength={300} rows={3} onChange={(e) => set({ bio: e.target.value })} className="rounded-xl border border-line bg-background px-3 py-2 outline-none focus:border-accent" />
        </label>
        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold">Links</p>
          {p.links.map((l, i) => (
            <div key={i} className="flex gap-2">
              <input value={l.label} maxLength={24} placeholder="Label" onChange={(e) => set({ links: p.links.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })} className={`${field} max-w-40`} />
              <input value={l.url} placeholder="https://…" onChange={(e) => set({ links: p.links.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)) })} className={field} />
              <button type="button" aria-label="Remove link" onClick={() => set({ links: p.links.filter((_, j) => j !== i) })} className="rounded-full px-3 text-muted hover:bg-foreground/[.05]">
                ✕
              </button>
            </div>
          ))}
          {p.links.length < 5 && (
            <button type="button" onClick={() => set({ links: [...p.links, { label: "", url: "" }] })} className="self-start rounded-full border border-line px-3 py-1.5 text-sm font-semibold hover:bg-accent/10">
              Add a link
            </button>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold">Profile color</p>
          <div className="flex flex-wrap gap-2">
            {ACCENTS.map((a) => (
              <button
                key={a || "default"}
                type="button"
                aria-label={a ? `Color ${a}` : "Default color"}
                aria-pressed={p.accent === a}
                onClick={() => set({ accent: a })}
                className={`h-8 w-8 rounded-full border-2 ${p.accent === a ? "border-foreground" : "border-transparent"}`}
                style={{ background: a || "var(--accent)" }}
              />
            ))}
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={p.public} onChange={(e) => set({ public: e.target.checked })} className="h-4 w-4 accent-[var(--accent)]" />
          Public profile (anyone can see it at game.jace.company/u/{p.username})
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" disabled={busy !== null || !dirty} onClick={() => void save()} className="h-10 rounded-full bg-accent px-6 font-semibold text-on-accent disabled:opacity-50">
            {busy === "save" ? "Saving…" : "Save profile"}
          </button>
          {msg && <p className={`text-sm font-semibold ${msg.ok ? "text-accent" : "text-danger"}`}>{msg.text}</p>}
        </div>
      </div>
    </section>
  );
}
