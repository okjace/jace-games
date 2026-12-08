"use client";

import { useEffect, useRef, useState } from "react";
import { setLook, useLook, type Look } from "./ThemeContext";

const OPTIONS: [Look, string, string][] = [
  ["auto", "🖥️", "System"],
  ["light", "☀️", "Light"],
  ["dark", "🌙", "Dark"],
];

/** System / light / dark, as a row of buttons (profile settings). Saved to your account when signed in. */
export function LookToggle() {
  const look = useLook();
  return (
    <div className="flex rounded-full border border-line p-1 text-sm font-semibold" role="radiogroup" aria-label="Appearance">
      {OPTIONS.map(([v, icon, label]) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={look === v}
          onClick={() => setLook(v)}
          className={`flex-1 rounded-full px-3 py-1 ${look === v ? "bg-accent text-on-accent" : "hover:bg-accent/10"}`}
        >
          {icon} {label}
        </button>
      ))}
    </div>
  );
}

/** The light/dark button in the top bar. Always on the page, so "System" follows the computer as it changes. */
export function LookMenu() {
  const look = useLook();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("pointerdown", away);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("pointerdown", away);
      window.removeEventListener("keydown", esc);
    };
  }, [open]);
  const current = OPTIONS.find(([v]) => v === look) ?? OPTIONS[0];
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={`Appearance: ${current[2]}`}
        title={`Appearance: ${current[2]}`}
        className="flex h-9 w-9 items-center justify-center rounded-full text-lg hover:bg-foreground/[.06]"
      >
        {current[1]}
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-11 z-50 flex w-40 flex-col gap-0.5 rounded-2xl border border-line bg-panel p-1.5 text-sm text-foreground shadow-xl">
          {OPTIONS.map(([v, icon, label]) => (
            <button
              key={v}
              type="button"
              role="menuitemradio"
              aria-checked={look === v}
              onClick={() => {
                setLook(v);
                setOpen(false);
              }}
              className={`flex items-center gap-2 rounded-xl px-3 py-2 text-left ${look === v ? "bg-accent/15 font-semibold" : "hover:bg-accent/10"}`}
            >
              <span aria-hidden="true">{icon}</span>
              {label}
              {look === v && <span className="ml-auto text-accent">✓</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
