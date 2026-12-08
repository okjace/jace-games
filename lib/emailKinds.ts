/**
 * The kinds of email Jace Live can send, and whether each is on until
 * someone changes it. Shared by the server (lib/email.ts) and the profile's
 * email settings card.
 */
export const EMAIL_KINDS = {
  community: { label: "💖 likes, remixes and records", desc: "someone remixed your theme, your theme or Studio game hit a milestone, or someone beat your top score", on: true },
  moderation: { label: "🛡️ stuff about your creations", desc: "if a moderator takes down (or puts back) one of your themes, Studio games or sets", on: true },
  gameReports: { label: "📊 game reports", desc: "after a game with questions that you host or play solo: how everyone did on each question", on: false },
  games: { label: "🏁 game recaps", desc: "after a hosted game you played in ends: your place, your score and the replay", on: false },
  weekly: { label: "🗓️ weekly challenge results", desc: "every Monday, how you did in last week's challenge (only if you played it)", on: false },
  reports: { label: "🚩 new reports", desc: "moderators only: when someone reports a game, theme or set", on: true },
} as const;

export type EmailKind = keyof typeof EMAIL_KINDS;
export type EmailPrefs = Partial<Record<EmailKind, boolean>>;

export const isEmailKind = (k: unknown): k is EmailKind => typeof k === "string" && k in EMAIL_KINDS;

/** Whether someone gets this kind of email (their choice, or the default). */
export const emailOn = (prefs: EmailPrefs | undefined, kind: EmailKind) => prefs?.[kind] ?? EMAIL_KINDS[kind].on;
