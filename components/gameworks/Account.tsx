"use client";
import { useEffect, useRef, useState } from "react";
import { useScores } from "@/components/ScoresProvider";

const JACE_ACCOUNT = "https://jaceo.vercel.app/account";

/** Gameworks' account button: who's signed in, their profile, Jace account settings, switching and signing out. */
export function GameworksAccount() {
  const { user } = useScores();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => box.current && !box.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);
  if (!user) return <a href="/api/auth/signin?next=%2F" className="rounded-full bg-accent px-4 py-1.5 text-sm font-semibold text-on-accent">Sign in</a>;
  const row = "block w-full rounded-xl px-3 py-2 text-left text-sm hover:bg-foreground/[.06]";
  return (
    <div ref={box} className="relative">
      <button onClick={() => setOpen(!open)} className="flex items-center gap-2 rounded-full border border-line py-1 pl-1 pr-3 text-sm font-semibold hover:border-accent" aria-expanded={open}>
        {user.picture ? <img src={user.picture} alt="" className="h-7 w-7 rounded-full object-cover" /> : <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent text-xs font-black text-on-accent">{user.username[0]?.toUpperCase()}</span>}
        {user.username}
      </button>
      {open && (
        <div className="absolute right-0 top-11 z-50 w-60 rounded-2xl border border-line bg-panel p-2 shadow-xl">
          <p className="px-3 py-1 text-xs text-muted">Signed in as <b>@{user.username}</b></p>
          <a className={row} href={`https://game.jace.company/u/${encodeURIComponent(user.username)}`}>Your public profile</a>
          <a className={row} href="https://game.jace.company/profile">Edit your profile</a>
          <a className={row} href={JACE_ACCOUNT} target="_blank" rel="noreferrer">Jace account settings ↗</a>
          <a className={row} href="/api/auth/signin?add=1&next=%2F">Switch account</a>
          <form action="/api/auth/signout" method="post"><button className={row + " text-danger"}>Sign out</button></form>
        </div>
      )}
    </div>
  );
}
