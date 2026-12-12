/*
 * Jace Games achievements for browser games hosted on game.jace.company.
 * <script src="/store-games/jace-play.js" data-game="<game id>"></script>, then JacePlay.unlock("id").
 * The play key comes from the launcher (#jace_play_token=…) or, on the site, from your sign-in.
 */
window.JacePlay = (() => {
  const game = document.currentScript?.dataset.game ?? "";
  let keyP = null;
  let told = false;
  const sent = new Set();
  const key = () =>
    (keyP ??= (() => {
      const fromHash = new URLSearchParams(location.hash.slice(1)).get("jace_play_token");
      if (fromHash) return Promise.resolve(fromHash);
      return fetch("/api/play/start", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ game }) })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => d?.token ?? null)
        .catch(() => null);
    })());

  function toast(html, ms = 3500) {
    const t = document.createElement("div");
    t.innerHTML = html;
    Object.assign(t.style, { position: "fixed", left: "50%", bottom: "24px", transform: "translateX(-50%)", background: "#14231c", color: "#fff", border: "1px solid #1f9d5a", borderRadius: "14px", padding: "10px 16px", font: "600 15px system-ui, sans-serif", zIndex: 99, boxShadow: "0 10px 30px rgba(0,0,0,.4)" });
    document.body.append(t);
    setTimeout(() => t.remove(), ms);
  }

  async function unlock(id) {
    if (sent.has(id)) return;
    sent.add(id);
    const k = await key();
    if (!k) {
      if (!told) {
        told = true;
        toast(`<a href="/api/auth/signin?next=${encodeURIComponent(location.pathname)}" style="color:#5fe39a">Sign in to Jace Games</a> to earn achievements`, 6000);
      }
      return;
    }
    const r = await fetch("/api/play/unlock", { method: "POST", headers: { Authorization: "Bearer " + k, "Content-Type": "application/json" }, body: JSON.stringify({ achievement: id }) })
      .then((x) => x.json())
      .catch(() => null);
    if (r?.new) toast(`🏆 Achievement unlocked: ${r.name.replace(/[<>&]/g, "")}`);
  }
  // Full screen: on the first click or key (browsers need one), with a button and F to switch.
  const fs = () => document.fullscreenElement;
  const enter = () => !fs() && document.documentElement.requestFullscreen?.().catch(() => {});
  const toggle = () => (fs() ? document.exitFullscreen?.() : enter());
  let asked = false;
  const firstInput = (e) => {
    if (asked || e.target?.id === "jp-full") return;
    asked = true;
    enter();
  };
  addEventListener("pointerdown", firstInput, { capture: true });
  addEventListener("keydown", (e) => {
    if (e.key === "f" || e.key === "F") { asked = true; return toggle(); }
    firstInput(e);
  }, { capture: true });
  addEventListener("DOMContentLoaded", () => {
    const b = document.createElement("button");
    b.id = "jp-full";
    b.textContent = "⛶";
    b.title = "Full screen (F)";
    b.setAttribute("aria-label", "Full screen");
    Object.assign(b.style, { position: "fixed", top: "10px", right: "10px", zIndex: 98, width: "40px", height: "40px", borderRadius: "12px", border: "1px solid rgba(255,255,255,.3)", background: "rgba(0,0,0,.35)", color: "#fff", font: "20px system-ui", cursor: "pointer" });
    b.addEventListener("pointerdown", (e) => e.stopPropagation());
    b.addEventListener("click", (e) => { e.stopPropagation(); asked = true; toggle(); });
    document.body.append(b);
  });
  // Start getting the key right away, so the first unlock is quick.
  key();
  return { unlock };
})();
