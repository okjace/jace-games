import type { Metadata } from "next";

export const metadata: Metadata = { title: "Docs · Jace Gameworks", description: "How to publish free games to the Jace Games store: uploads, versions, store pages, studios and achievements." };

const SECTIONS: [string, string][] = [
  ["start", "Getting started"],
  ["files", "Game files"],
  ["versions", "Versions"],
  ["page", "Store page"],
  ["visibility", "Who can see it"],
  ["review", "Review"],
  ["studios", "Studios"],
  ["storage", "Storage"],
  ["achievements", "Achievements"],
  ["api", "Achievements API"],
  ["launcher", "How the launcher runs games"],
];

const h2 = "scroll-mt-24 font-display text-2xl font-extrabold tracking-tight";
const code = "overflow-x-auto rounded-2xl border border-line bg-foreground/[.05] p-4 text-xs leading-relaxed";
const box = "flex flex-col gap-3";

function Code({ children }: { children: string }) {
  return <pre className={code}>{children}</pre>;
}

/** Gameworks' docs (gameworks.jace.company/docs). */
export default function Docs() {
  return (
    <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-10 lg:grid-cols-[200px_1fr]">
      <nav className="top-20 hidden h-max flex-col gap-1 text-sm lg:sticky lg:flex" aria-label="On this page">
        {SECTIONS.map(([id, name]) => (
          <a key={id} href={`#${id}`} className="rounded-lg px-2 py-1 text-muted hover:bg-foreground/[.05] hover:text-foreground">{name}</a>
        ))}
      </nav>
      <article className="flex min-w-0 flex-col gap-10 leading-relaxed">
        <header>
          <h1 className="font-display text-4xl font-extrabold tracking-tight">Gameworks docs</h1>
          <p className="text-muted">Everything about publishing free games to the Jace Games store.</p>
        </header>

        <section id="start" className={box}>
          <h2 className={h2}>Getting started</h2>
          <p>Every game in the Jace Games store is free to download and play. To publish, your Jace account needs:</p>
          <ul className="list-disc pl-6">
            <li>an email address added and confirmed;</li>
            <li>2FA turned on (an authenticator app or email codes);</li>
            <li>to not be banned or muted.</li>
          </ul>
          <p>Turn these on in your Jace account settings, then sign out of Gameworks and back in. The same checks apply to joining a studio.</p>
          <ol className="list-decimal pl-6">
            <li><b>Publish a game</b>: name, descriptions, pictures, trailer and the content questions.</li>
            <li>Upload your first <b>version</b> (until then the game is a draft and isn&apos;t sent for review).</li>
            <li>Wait for <b>review</b>. You get an email when it&apos;s approved or needs changes.</li>
          </ol>
        </section>

        <section id="files" className={box}>
          <h2 className={h2}>Game files</h2>
          <p>Upload one file per system (Windows, Mac, Linux). What the launcher does with it:</p>
          <ul className="list-disc pl-6">
            <li><b>.zip, .tar.gz, .tar.xz</b>: unpacked into its own folder and added to the player&apos;s library. Best for games with many files.</li>
            <li><b>.AppImage</b> (Linux): made runnable and added to the library.</li>
            <li><b>.exe, .msi, .dmg, .pkg</b>: the installer opens for the player.</li>
          </ul>
          <h3 className="font-bold">Zips: start program and first-run script</h3>
          <p>When you upload a zip, two boxes appear:</p>
          <ul className="list-disc pl-6">
            <li><b>Program to start</b>: the path inside the zip of what starts your game, like <code>MyGame/run.sh</code> or <code>MyGame.exe</code>. Leave it empty and the launcher guesses (it prefers <code>run_game.sh</code> and <code>start.sh</code>, then a program named like your game).</li>
            <li><b>First-run script</b> (optional): runs once, before the game&apos;s first start, from its own folder. Use it for setup like installing extras. <code>.sh</code>, <code>.bat</code>/<code>.cmd</code> and <code>.ps1</code> work.</li>
          </ul>
          <p>Paths are inside the zip: no leading <code>/</code> and no <code>..</code>. If your zip has one top folder, you can leave it out.</p>
          <p><b>SHA-256</b> (optional): give your file&apos;s SHA-256 and the launcher checks every download against it, deleting files that don&apos;t match.</p>
        </section>

        <section id="versions" className={box}>
          <h2 className={h2}>Versions</h2>
          <p>Each new version (like 1.1) gets its own files and a &quot;What&apos;s new&quot; note. Every version is reviewed before it&apos;s in the store. Older versions stay downloadable from the store page, so players can go back.</p>
          <p>Limits: <b>250 GB</b> per version (all systems together) and <b>470 GB</b> for all versions of one game.</p>
        </section>

        <section id="page" className={box}>
          <h2 className={h2}>Store page</h2>
          <ul className="list-disc pl-6">
            <li><b>Picture</b>: the cover, shown on store cards and at the top of the page.</li>
            <li><b>Screenshots</b>: up to 8. <b>Trailer</b>: an uploaded video (MP4 or WebM) or a YouTube link. Pictures and videos can be up to 1 GB each.</li>
            <li><b>Short description</b> for cards, and <b>About this game</b> for the page.</li>
            <li><b>Tags, languages, features</b> (single player, multiplayer, controller and more) and <b>system requirements</b> per system.</li>
            <li><b>Content questions</b>: they set the game&apos;s rating (Everyone, Teen, Violent or Mature). Answer honestly: players filter by rating.</li>
          </ul>
          <p>Use <b>See its store page</b> while editing to see the page as players will, even before it&apos;s approved.</p>
        </section>

        <section id="visibility" className={box}>
          <h2 className={h2}>Who can see it</h2>
          <ul className="list-disc pl-6">
            <li><b>Public</b>: in the store for everyone.</li>
            <li><b>Unlisted</b>: not listed or searchable, but anyone with the link can open and download it.</li>
            <li><b>Private</b>: only you (and your studio).</li>
          </ul>
          <h3 className="font-bold">Release date</h3>
          <p>It starts as the day you publish. Pick a future date and tick <b>Make it public on this date</b>: the game stays hidden until that day, then goes public by itself (it still needs to be approved). Once a game is out, changing the date only changes what its store page says.</p>
        </section>

        <section id="review" className={box}>
          <h2 className={h2}>Review</h2>
          <p>Games and versions are checked before they&apos;re in the store: that they work, are free, are kid-friendly where their rating says so, and are rated honestly. You get an email with the result and any note. Editing a game sends it back for review.</p>
        </section>

        <section id="studios" className={box}>
          <h2 className={h2}>Studios</h2>
          <p>Publish as a team. Create a studio on your dashboard (up to 3), then invite people by their Jace Games username.</p>
          <ul className="list-disc pl-6">
            <li><b>Owner</b>: everything, including deleting the studio (once its games are deleted).</li>
            <li><b>Admins</b>: publish and edit the studio&apos;s games, rename the studio, invite and remove people.</li>
            <li><b>Members</b>: listed on the studio page.</li>
          </ul>
          <p>When publishing, choose <b>Publish as</b> to pick yourself or a studio. Games keep the studio they were published as.</p>
        </section>

        <section id="storage" className={box}>
          <h2 className={h2}>Storage</h2>
          <p>Each account and each studio can store <b>650 GB</b> across all its games. Need more? Click <b>Need more? Ask</b> under any storage bar (on your dashboard and next to every upload), say how much and why. You&apos;ll get an email with the answer.</p>
        </section>

        <section id="achievements" className={box}>
          <h2 className={h2}>Achievements</h2>
          <p>Add achievements on your game&apos;s edit page under <b>Achievements</b>. Each has:</p>
          <ul className="list-disc pl-6">
            <li><b>ID</b>: what your game sends to unlock it, like <code>first_win</code> (a–z, 0–9, _ and -). Don&apos;t change it once players have it.</li>
            <li><b>Name</b> and <b>how to get it</b>.</li>
            <li><b>Hidden</b>: players see &quot;Hidden achievement&quot; until they unlock it.</li>
          </ul>
          <p>Up to 100 per game. Players see them on the store page, in their library (the Achievements tab) and in the in-game overlay, each with the share of players who have it.</p>
        </section>

        <section id="api" className={box}>
          <h2 className={h2}>Achievements API</h2>
          <p>When the Jace Games Launcher (0.6 or newer) starts your game, it sets these environment variables:</p>
          <ul className="list-disc pl-6">
            <li><code>JACE_PLAY_TOKEN</code>: the play key. It works for 24 hours, only for this player and your game.</li>
            <li><code>JACE_PLAY_API</code>: <code>https://game.jace.company/api/play</code></li>
            <li><code>JACE_GAME_ID</code>: your game&apos;s ID.</li>
          </ul>
          <p>If <code>JACE_PLAY_TOKEN</code> is missing, the game wasn&apos;t started from the launcher (or the player was offline): skip achievements and keep playing normally.</p>

          <h3 className="font-bold">Unlock an achievement</h3>
          <Code>{`POST https://game.jace.company/api/play/unlock
Authorization: Bearer <JACE_PLAY_TOKEN>
Content-Type: application/json

{"achievement": "first_win"}

→ 200 {"unlocked": "first_win", "new": true, "name": "First win"}`}</Code>
          <p>Unlocking one again is fine (<code>&quot;new&quot;: false</code>). Up to 120 unlocks a minute.</p>

          <h3 className="font-bold">What the player has</h3>
          <Code>{`GET https://game.jace.company/api/play/achievements
Authorization: Bearer <JACE_PLAY_TOKEN>

→ 200 {"players": 12, "achievements": [
  {"key": "first_win", "name": "First win", "description": "Win a round",
   "hidden": false, "percent": 50, "unlocked_at": "2026-12-12T18:00:00Z"}
]}`}</Code>
          <p>Anyone can read a game&apos;s list (without what a player has) at <code>GET /api/play/games/&lt;game id&gt;/achievements</code>.</p>

          <h3 className="font-bold">Errors</h3>
          <ul className="list-disc pl-6">
            <li><b>401</b>: no play key, or it expired. Start the game from the launcher again.</li>
            <li><b>404</b>: no achievement with that ID. Add it on Gameworks first.</li>
            <li><b>429</b>: too many unlocks at once. Slow down.</li>
          </ul>
          <p>Errors come back as <code>{`{"error": "…"}`}</code>. Don&apos;t let a failed unlock stop your game.</p>

          <h3 className="font-bold">JavaScript / Node / Electron</h3>
          <Code>{`async function unlock(id) {
  const key = process.env.JACE_PLAY_TOKEN;
  if (!key) return;
  try {
    await fetch("https://game.jace.company/api/play/unlock", {
      method: "POST",
      headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
      body: JSON.stringify({ achievement: id }),
    });
  } catch {}
}
unlock("first_win");`}</Code>

          <h3 className="font-bold">Python (Pygame and others)</h3>
          <Code>{`import os, json, threading, urllib.request

def unlock(achievement):
    key = os.environ.get("JACE_PLAY_TOKEN")
    if not key:
        return
    def send():
        try:
            req = urllib.request.Request(
                "https://game.jace.company/api/play/unlock",
                data=json.dumps({"achievement": achievement}).encode(),
                headers={"Authorization": "Bearer " + key, "Content-Type": "application/json"})
            urllib.request.urlopen(req, timeout=10)
        except Exception:
            pass
    threading.Thread(target=send, daemon=True).start()  # doesn't freeze the game

unlock("first_win")`}</Code>

          <h3 className="font-bold">Godot 4 (GDScript)</h3>
          <Code>{`func unlock(id: String) -> void:
    var key := OS.get_environment("JACE_PLAY_TOKEN")
    if key == "":
        return
    var http := HTTPRequest.new()
    add_child(http)
    http.request_completed.connect(func(_r, _c, _h, _b): http.queue_free())
    http.request("https://game.jace.company/api/play/unlock",
        ["Authorization: Bearer " + key, "Content-Type: application/json"],
        HTTPClient.METHOD_POST, JSON.stringify({"achievement": id}))`}</Code>

          <h3 className="font-bold">Unity (C#)</h3>
          <Code>{`using System.Collections;
using UnityEngine;
using UnityEngine.Networking;

public class JaceAchievements : MonoBehaviour {
    public void Unlock(string id) => StartCoroutine(Send(id));
    IEnumerator Send(string id) {
        var key = System.Environment.GetEnvironmentVariable("JACE_PLAY_TOKEN");
        if (string.IsNullOrEmpty(key)) yield break;
        var body = System.Text.Encoding.UTF8.GetBytes("{\\"achievement\\":\\"" + id + "\\"}");
        using var req = new UnityWebRequest("https://game.jace.company/api/play/unlock", "POST");
        req.uploadHandler = new UploadHandlerRaw(body);
        req.downloadHandler = new DownloadHandlerBuffer();
        req.SetRequestHeader("Authorization", "Bearer " + key);
        req.SetRequestHeader("Content-Type", "application/json");
        yield return req.SendWebRequest();
    }
}`}</Code>

          <h3 className="font-bold">Command line (testing)</h3>
          <Code>{`curl -X POST https://game.jace.company/api/play/unlock \\
  -H "Authorization: Bearer $JACE_PLAY_TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{"achievement":"first_win"}'`}</Code>
          <p><b>Testing:</b> achievements work once your game is approved and in the store. Start it from the launcher, then check the game&apos;s Achievements tab in the launcher or overlay (press Refresh).</p>
        </section>

        <section id="launcher" className={box}>
          <h2 className={h2}>How the launcher runs games</h2>
          <ul className="list-disc pl-6">
            <li>Downloads go to the player&apos;s downloads folder. Players can pause, resume and cancel, and delete a game&apos;s files later.</li>
            <li>The game starts from its own folder, so relative paths to your files work.</li>
            <li>The launcher counts play time while your game runs, and players can open the overlay (Shift+Tab by default) over it.</li>
            <li>Players can close your game from the overlay: it&apos;s asked to close first, then forced after 4 seconds. Save often.</li>
          </ul>
        </section>
      </article>
    </div>
  );
}
