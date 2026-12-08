import { NextResponse } from "next/server";
import { sendEmail } from "@/lib/email";
import { allow } from "@/lib/rateLimit";
import { getSession } from "@/lib/session";

const SAYS: Record<string, string> = {
  sent: "sent! check your inbox (n spam too).",
  no_email: "your Jace account doesn't have a confirmed email yet. add one in your Jace settings first.",
  turned_off: "you turned off \"Emails from Jace's apps\" in your Jace settings, so Jace didn't send it.",
  not_signed_up: "Jace doesn't know you signed in here yet. sign out and back in, then try again.",
  rate_limited: "too many emails today. try again tomorrow.",
  failed: "couldn't send it right now. try again in a bit.",
};

/** POST: emails me a test email (so I can check emails work). A few per hour. */
export async function POST(): Promise<NextResponse> {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  if (!allow(`test-email:${session.user.id}`, 3, 3_600_000)) return NextResponse.json({ error: "you already sent a few test emails. try again in an hour." }, { status: 429 });
  const result = await sendEmail(session.user.id, null, {
    subject: "Your test email from Jace Live",
    heading: "📬 emails work!",
    message: `Hi ${session.user.displayName || session.user.username}! This is the test email you asked for. If you're reading this, Jace Live emails r getting to you.\n\nU can pick which emails you get in your profile on Jace Live.`,
    button: { label: "Open your email settings", url: "/profile" },
  });
  return NextResponse.json({ result, message: SAYS[result] ?? SAYS.failed }, { status: result === "sent" ? 200 : result === "failed" ? 502 : 200 });
}
