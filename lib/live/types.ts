/**
 * Jace Live: question sets and the games hosted from them.
 *
 * A set holds questions. Players are never sent anything that gives the
 * answer away: `forPlayers()` strips correct answers (and for custom-HTML
 * questions, the accepted values) before a question leaves the server.
 */

import { cleanMedia, type QuestionMedia } from "./media";

export type QuestionType = "choice" | "truefalse" | "type" | "html";

export type Question = {
  id: string;
  type: QuestionType;
  /** The question text. Markdown: bold, italics, lists, links, code (see components/live/Markdown.tsx). */
  prompt: string;
  /** Pictures and videos shown with the question (see lib/live/media.ts). */
  media?: QuestionMedia[];
  /**
   * Optional HTML shown with the question (all types), or for "html"
   * questions the whole interactive question. It runs in a sandboxed iframe
   * with no network access; "html" questions answer with jace.answer(value).
   */
  html?: string;
  /** choice: 2–4 options. truefalse: ["True", "False"]. */
  choices?: string[];
  /** choice / truefalse: indexes of the right options. */
  correct?: number[];
  /** type / html: accepted answers (compared ignoring case, spaces and punctuation at the ends). */
  accepted?: string[];
  /** Rare Finds: how rare each accepted answer is (1 common … 5 legendary), keyed by the normalized answer. */
  rarity?: Record<string, number>;
  /** Seconds to answer in Classic. */
  time: number;
  /** 1 = normal, 2 = double points, 0 = no points (a poll). */
  points: 0 | 1 | 2;
};

export type PlayerQuestion = Omit<Question, "correct" | "accepted" | "rarity">;

/** Made with AI: "helper" = through the AI helper (locked on), "self" = the maker turned it on. */
export type AiMark = "helper" | "self" | null;

/** The AI mark after a save: "helper" can never be taken off; otherwise what the maker picked. */
export function nextAiMark(current: AiMark | undefined, asked: unknown): AiMark {
  if (current === "helper" || asked === "helper") return "helper";
  if (asked === "self" || asked === true) return "self";
  if (asked === null || asked === false || asked === "") return null;
  return current ?? null;
}

export type LiveSet = {
  id: string;
  owner_id: string;
  owner_name: string;
  title: string;
  description: string;
  cover: string;
  tags: string[];
  visibility: "public" | "unlisted" | "private";
  questions: Question[];
  plays: number;
  removed: boolean;
  /** Checked by the site owner: shown with a ✓ Verified badge. */
  verified?: boolean;
  /** Made with AI: "helper" (the AI helper; always on) or "self" (the maker said so). */
  ai?: AiMark;
  created_at: string;
  updated_at: string;
};

export type SetSummary = Omit<LiveSet, "questions"> & { questionCount: number };

/** The longest a timed game can be (minutes: 24 hours). 0 minutes means forever (till the host presses End). */
export const MAX_MINUTES = 24 * 60;
/** The shortest timed game (minutes: 10 seconds). Minutes can have seconds in them (1.5 = 1:30). */
export const MIN_MINUTES = 10 / 60;

export type LiveMode = "classic" | "gold" | "rocket" | "tower" | "snack" | "factory" | "fishing" | "hack" | "baseball" | "custom" | "banana" | "summit" | "survival" | "boss" | "tug" | "hatchery" | "pinata" | "rare" | "territory" | "vault" | "king" | "memory" | "sweep" | "stack" | "snake" | "mparty" | "sled" | "beacon" | "flag";

export type ModeDef = {
  name: string;
  icon: string;
  blurb: string;
  needsSet: boolean;
  selfPaced: boolean;
  /** How a score reads, e.g. "💰 1,200". */
  unit: (n: number) => string;
};

const num = (n: number) => n.toLocaleString("en-US");

export const MODES: Record<LiveMode, ModeDef> = {
  classic: {
    name: "Classic",
    icon: "🏁",
    blurb: "Everyone answers the same question on the big screen. Faster right answers score more.",
    needsSet: true,
    selfPaced: false,
    unit: num,
  },
  gold: {
    name: "Gold Rush",
    icon: "💰",
    blurb: "Answer at your own pace. Every right answer opens a chest: gold, double it, or steal and swap with others.",
    needsSet: false,
    selfPaced: true,
    unit: (n) => "💰 " + num(n),
  },
  rocket: {
    name: "Rocket Race",
    icon: "🚀",
    blurb: "Right answers boost your rocket. First to 100% wins.",
    needsSet: false,
    selfPaced: true,
    unit: (n) => n + "%",
  },
  tower: {
    name: "Tower Siege",
    icon: "🏰",
    blurb: "Earn coins, build and upgrade towers, then send the next wave. Hold out the longest to win.",
    needsSet: false,
    selfPaced: true,
    unit: (n) => "🏰 " + num(n),
  },
  snack: {
    name: "Snack Shack",
    icon: "🍔",
    blurb: "Answer to restock, serve hungry customers before they walk out, and upgrade your shack. Most cash wins.",
    needsSet: false,
    selfPaced: true,
    unit: (n) => "$" + num(n),
  },
  factory: {
    name: "Gadget Factory",
    icon: "🏭",
    blurb: "Earn coins to buy machines that build gadgets for you. Watch for power surges and glitches. Most gadgets wins.",
    needsSet: false,
    selfPaced: true,
    unit: (n) => "⚙️ " + num(n),
  },
  fishing: {
    name: "Lake Frenzy",
    icon: "🎣",
    blurb: "Every right answer is a cast. Reel in fish, rare lake monsters, junk and frenzies. Heaviest haul wins.",
    needsSet: false,
    selfPaced: true,
    unit: (n) => num(n) + " lb",
  },
  hack: {
    name: "Code Breakers",
    icon: "🕵️",
    blurb: "Pick a secret password, mine bits, and crack rivals' passwords to steal theirs. Most bits wins.",
    needsSet: false,
    selfPaced: true,
    unit: (n) => num(n) + " bits",
  },
  baseball: {
    name: "Home Run Derby",
    icon: "⚾",
    blurb: "Every right answer puts you up to bat: press HIT for singles, doubles and homers. Wrong answers are strikes. Most runs wins.",
    needsSet: false,
    selfPaced: true,
    unit: (n) => num(n) + (n === 1 ? " run" : " runs"),
  },
  banana: {
    name: "Banana Bonanza",
    icon: "🍌",
    blurb: "Every right answer peels a random banana event: golden bananas, monkey raids, banana rain, rotten bunches… and sometimes you GO BANANAS. Most bananas wins.",
    needsSet: false,
    selfPaced: true,
    unit: (n) => "🍌 " + num(n),
  },
  summit: {
    name: "Summit Climb",
    icon: "🏔️",
    blurb: "No luck, just answers: each right one climbs a step (two on a streak), wrong ones slide you back. First to the summit wins.",
    needsSet: true,
    selfPaced: true,
    unit: (n) => `${num(n)} step${n === 1 ? "" : "s"}`,
  },
  survival: {
    name: "Last One Standing",
    icon: "❤️",
    blurb: "No luck: everyone has 3 lives and every wrong answer costs one. Most right answers wins; it's over when everyone's out.",
    needsSet: true,
    selfPaced: true,
    unit: (n) => `${num(n)} right`,
  },
  boss: {
    name: "Boss Battle",
    icon: "🐉",
    blurb: "The whole room vs one boss, no luck: right answers hit it (harder on a streak), wrong ones heal it. Beat it together!",
    needsSet: true,
    selfPaced: true,
    unit: (n) => `${num(n)} dmg`,
  },
  tug: {
    name: "Tug of War",
    icon: "🪢",
    blurb: "Red vs Blue, no luck: every right answer pulls the rope your way (harder on a streak). First team to drag it over the line wins.",
    needsSet: true,
    selfPaced: true,
    unit: (n) => `${num(n)} pull${n === 1 ? "" : "s"}`,
  },
  hatchery: {
    name: "Dragon Hatchery",
    icon: "🥚",
    blurb: "Every right answer hatches a dragon egg. Collect all 15 (the rarest are mighty). Most dragon power wins.",
    needsSet: false,
    selfPaced: true,
    unit: (n) => `⚡ ${num(n)}`,
  },
  pinata: {
    name: "Piñata Party",
    icon: "🪅",
    blurb: "Every right answer whacks the piñata: candy, candy explosions, and the rare golden piñata. Most candy wins.",
    needsSet: false,
    selfPaced: true,
    unit: (n) => `🍬 ${num(n)}`,
  },
  mparty: {
    name: "Memory Party",
    icon: "🎴",
    blurb: "One big memory board for the whole room! Each right answer = flip 2 cards. EVRYONE sees every flip, so watch close. Matches r urs (n keep your turn going). Most pairs wins.",
    needsSet: false,
    selfPaced: true,
    unit: (n) => `${num(n)} pts`,
  },
  snake: {
    name: "Snake Arena",
    icon: "🐍",
    blurb: "Everyone in one big arena: steer your snake, eat glowy food, boost, and make others bonk into you. Right answers make you WAY longer. Longest snake wins!",
    needsSet: false,
    selfPaced: true,
    unit: (n) => `${num(n)} long`,
  },
  territory: {
    name: "Territory Wars",
    icon: "🗺️",
    blurb: "Skill and strategy: every right answer earns moves to claim squares on one shared map, next to your own land. Steal squares from rivals (2 moves), but land boxed in on every side is safe. Most land wins.",
    needsSet: false,
    selfPaced: true,
    unit: (n) => `${num(n)} land`,
  },
  vault: {
    name: "Vault Cracker",
    icon: "🔐",
    blurb: "Logic: every right answer is one guess at a secret 4-symbol code. Each guess tells you how many are in the right spot and how many are in the code but elsewhere. Fewer guesses, more points.",
    needsSet: false,
    selfPaced: true,
    unit: (n) => `${num(n)} pts`,
  },
  king: {
    name: "King of the Hill",
    icon: "👑",
    blurb: "Skill, everyone vs the king: right answers attack the king's shield (twice as hard on a streak) until the crown falls to you. As king, fortify with right answers, but wrong ones crack your shield. Every second on the throne scores.",
    needsSet: false,
    selfPaced: true,
    unit: (n) => `${num(n)}s 👑`,
  },
  memory: {
    name: "Memory Match",
    icon: "🧠",
    blurb: "Memory: every right answer is a turn to flip two cards. Matches score, keep your turn and build a combo. Clear a board for a bonus and a bigger one.",
    needsSet: false,
    selfPaced: true,
    unit: (n) => `${num(n)} pts`,
  },
  sweep: {
    name: "Minefield",
    icon: "💣",
    blurb: "Logic: right answers earn reveals on your own minefield. Numbers tell you how many mines touch a square. Flag freely, clear the board for a big bonus, but hit a mine and you lose points and the board.",
    needsSet: false,
    selfPaced: true,
    unit: (n) => `${num(n)} pts`,
  },
  stack: {
    name: "Sky Stacker",
    icon: "🏗️",
    blurb: "Timing: every right answer gives you a block swinging over your tower. Tap to drop it; whatever hangs over the edge is cut off. Perfect drops keep your width. It gets faster as you climb.",
    needsSet: false,
    selfPaced: true,
    unit: (n) => `${num(n)} pts`,
  },
  beacon: {
    name: "Beacon Rush",
    icon: "🔦",
    blurb: "Team tactics, no weapons: Gold sneaks a glowing beacon to site A or B, Blue stops them with freeze tag (tap to freeze, stand by a frozen buddy to thaw them). Right answers = coins for speed boots, shields and dashes. First team to 5 rounds!",
    needsSet: false,
    selfPaced: true,
    unit: (n) => `${num(n)} pts`,
  },
  flag: {
    name: "Flag Frenzy",
    icon: "🚩",
    blurb: "Capture the flag: grab the other team's flag and run it home while urs is safe. Freeze tag stops runners (frozen players thaw in a few secs). Right answers = coins for speed boots, shields and dashes. Most captures wins!",
    needsSet: false,
    selfPaced: true,
    unit: (n) => `${num(n)} pts`,
  },
  sled: {
    name: "Sled Dash",
    icon: "🛷",
    blurb: "Ride a sled down a snowy hill: dodge trees, rocks and snowmen, grab gifts, and it keeps getting faster! Right answers = coins for runs and shields. Best run wins.",
    needsSet: false,
    selfPaced: true,
    unit: (n) => `${num(n)} pts`,
  },
  rare: {
    name: "Rare Finds",
    icon: "💎",
    blurb: "Only for Rare Finds sets: name anything that fits each prompt, and rarer answers score more. 7 random prompts, 25 seconds each, guess as often as you like.",
    needsSet: true,
    selfPaced: true,
    unit: (n) => `${num(n)} pts`,
  },
  custom: {
    name: "Studio game",
    icon: "🧩",
    blurb: "Play a game someone made in Game Studio. Right answers earn coins to spend in it.",
    needsSet: false,
    selfPaced: true,
    unit: (n) => num(n) + " pts",
  },
};

/** Modes whose mini-game runs on the player's device; the server caps their score by what they earned. */
export const DEVICE_MODES: LiveMode[] = ["tower", "snack", "factory", "custom", "sled"];

export const LIMITS = {
  title: 80,
  description: 400,
  tags: 6,
  tag: 24,
  questions: 100,
  prompt: 1000,
  choice: 120,
  accepted: 60,
  html: 64 * 1024,
  setBytes: 1024 * 1024,
  name: 20,
  minTime: 5,
  maxTime: 120,
};

/** Normalizes a typed answer for comparison. */
export function normAnswer(s: string): string {
  return s
    .normalize("NFKC")
    .toLowerCase()
    .trim()
    .replace(/^[\s"'.,!?]+|[\s"'.,!?]+$/g, "")
    .replace(/\s+/g, " ");
}

/** What a player's device gets: the question without its answers. */
export function forPlayers(q: Question): PlayerQuestion {
  const { correct, accepted, rarity, ...rest } = q;
  void correct;
  void accepted;
  void rarity;
  return rest;
}

/** Checks an answer: choice/truefalse take an index, type/html take text. */
export function isCorrect(q: Question, answer: unknown): boolean {
  if (q.type === "choice" || q.type === "truefalse") {
    return typeof answer === "number" && (q.correct ?? []).includes(answer);
  }
  if (typeof answer !== "string") return false;
  const a = normAnswer(answer);
  return !!a && (q.accepted ?? []).some((x) => normAnswer(x) === a || closeEnough(answer, x));
}

/** For forgiving comparison: no accents, punctuation, extra spaces or a leading "a" / "an" / "the". */
function looseAnswer(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(the|a|an) /, "");
}

/** Edits between two strings, counting a swap of two neighbouring letters as one (Damerau-Levenshtein). */
function typos(a: string, b: string, limit: number): number {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

/**
 * Is a typed answer close enough to an accepted one? Small spelling mistakes
 * are forgiven in proportion to the answer's length (none for 3 letters or
 * fewer, so "cat" never matches "car"), spaces don't matter ("ice cream" =
 * "icecream"), and answers with numbers must have exactly the same numbers.
 */
export function closeEnough(typed: string, accepted: string): boolean {
  const a = looseAnswer(typed);
  const b = looseAnswer(accepted);
  if (!a || !b) return false;
  if (a === b) return true;
  const numbers = (s: string) => (s.match(/\d+(\.\d+)?/g) ?? []).map(Number).join(",");
  if (numbers(a) !== numbers(b)) return false;
  const x = a.replace(/ /g, "");
  const y = b.replace(/ /g, "");
  if (x === y) return true;
  const len = y.length;
  const allowed = len <= 3 ? 0 : len <= 7 ? 1 : len <= 14 ? 2 : 3;
  return allowed > 0 && typos(x, y, allowed) <= allowed;
}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

/**
 * Cleans a set's questions from the editor. Returns the questions, or why
 * they can't be saved. Unfinished questions are allowed while editing; the
 * host page only offers sets with at least one playable question.
 */
export function cleanQuestions(raw: unknown): { ok: true; questions: Question[] } | { ok: false; error: string } {
  if (!Array.isArray(raw)) return { ok: false, error: "Questions must be a list." };
  if (raw.length > LIMITS.questions) return { ok: false, error: `A set can have at most ${LIMITS.questions} questions.` };
  const out: Question[] = [];
  for (const [i, r] of raw.entries()) {
    const q = (r ?? {}) as Record<string, unknown>;
    const type = (["choice", "truefalse", "type", "html"] as const).find((t) => t === q.type);
    if (!type) return { ok: false, error: `Question ${i + 1} has an unknown type.` };
    const html = typeof q.html === "string" && q.html.trim() ? q.html : undefined;
    if (html && html.length > LIMITS.html) return { ok: false, error: `Question ${i + 1}'s HTML is over 64 KB.` };
    const time = Math.min(LIMITS.maxTime, Math.max(LIMITS.minTime, Math.round(Number(q.time) || 20)));
    const points = q.points === 0 || q.points === 2 ? q.points : 1;
    const base = {
      id: typeof q.id === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(q.id) ? q.id : `q${i}-${Math.random().toString(36).slice(2, 8)}`,
      type,
      prompt: str(q.prompt, LIMITS.prompt),
      ...(html ? { html } : {}),
      ...(cleanMedia(q.media).length ? { media: cleanMedia(q.media) } : {}),
      time,
      points: points as 0 | 1 | 2,
    };
    if (type === "choice" || type === "truefalse") {
      const choices =
        type === "truefalse"
          ? ["True", "False"]
          : (Array.isArray(q.choices) ? q.choices : []).slice(0, 4).map((c) => str(c, LIMITS.choice));
      const correct = (Array.isArray(q.correct) ? q.correct : [])
        .filter((n): n is number => Number.isInteger(n) && n >= 0 && n < choices.length)
        .slice(0, choices.length);
      out.push({ ...base, choices, correct: [...new Set(correct)] });
    } else {
      const accepted = (Array.isArray(q.accepted) ? q.accepted : [])
        .map((a) => str(a, LIMITS.choice).trim())
        .filter(Boolean)
        .slice(0, LIMITS.accepted);
      // Rare Finds: a tier (1–5) per accepted answer.
      let rarity: Record<string, number> | undefined;
      if (q.rarity && typeof q.rarity === "object" && !Array.isArray(q.rarity)) {
        const keys = new Set(accepted.map((x) => normAnswer(x)));
        rarity = {};
        for (const [k, v] of Object.entries(q.rarity as Record<string, unknown>).slice(0, 300)) {
          const key = normAnswer(String(k));
          if (keys.has(key) && Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 5) rarity[key] = v as number;
        }
        if (Object.keys(rarity).length === 0) rarity = undefined;
      }
      out.push({ ...base, accepted, ...(rarity ? { rarity } : {}) });
    }
  }
  return { ok: true, questions: out };
}

/** A question can be played once it has a prompt (or HTML) and a right answer. */
export function isPlayable(q: Question): boolean {
  const hasPrompt = !!q.prompt.trim() || !!q.html || (q.media?.length ?? 0) > 0;
  if (q.type === "choice") return hasPrompt && (q.choices ?? []).filter((c) => c.trim()).length >= 2 && (q.correct ?? []).length > 0 && (q.choices ?? []).every((c) => c.trim());
  if (q.type === "truefalse") return hasPrompt && (q.correct ?? []).length > 0;
  if (q.type === "html") return !!q.html && (q.accepted ?? []).length > 0;
  return hasPrompt && (q.accepted ?? []).length > 0;
}

/** Cleans a player's nickname. */
export function cleanName(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const name = raw
    .normalize("NFKC")
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, LIMITS.name);
  return name.length >= 1 ? name : null;
}
