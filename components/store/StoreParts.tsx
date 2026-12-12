"use client";

import { useState } from "react";

/** Client bits of the web store's game page: the screenshot viewer and counted download links. */
export function Shots({ urls }: { urls: string[] }) {
  const [big, setBig] = useState<string | null>(null);
  if (!urls.length) return null;
  return (
    <>
      <div className="flex gap-2 overflow-x-auto pb-2">
        {urls.map((u) => (
          <button key={u} onClick={() => setBig(u)} className="shrink-0">
            <img src={u} alt="Screenshot" className="h-28 w-48 rounded-xl object-cover hover:opacity-80" />
          </button>
        ))}
      </div>
      {big && (
        <button className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-6" onClick={() => setBig(null)} aria-label="Close">
          <img src={big} alt="Screenshot" className="max-h-full max-w-full rounded-xl" />
        </button>
      )}
    </>
  );
}

export function Download({ id, href, children, main }: { id: string; href: string; children: React.ReactNode; main?: boolean }) {
  return (
    <a
      href={href}
      rel="nofollow"
      onClick={() => void fetch(`/api/launcher/games/${id}/downloaded`, { method: "POST" }).catch(() => {})}
      className={main ? "inline-flex h-12 items-center justify-center rounded-full bg-accent px-6 font-semibold text-on-accent" : "inline-flex h-9 items-center rounded-full border border-line px-4 text-sm font-semibold hover:bg-accent/10"}
    >
      {children}
    </a>
  );
}
