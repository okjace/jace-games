import { NextResponse, type NextRequest } from "next/server";
import { getAccounts, markSignedOut, setAccountsCookie, withoutAccount } from "@/lib/accounts";
import { appOrigin } from "@/lib/routes";
import { clearSessionCookie, getSession } from "@/lib/session";

/**
 * Signs out of Jace Live (the Jace account itself stays signed in on Jace), and
 * stops the automatic sign-in from signing them straight back in.
 * ?all=1: "Sign out of all" also forgets every saved account on this device.
 * ?forget=1: also forgets the current account (its saved token goes too).
 */
export async function POST(req: NextRequest): Promise<NextResponse> {
  const params = req.nextUrl.searchParams;
  const res = NextResponse.redirect(new URL("/", appOrigin(req)), { status: 303 });
  clearSessionCookie(res);
  markSignedOut(res);
  if (params.get("all") === "1") setAccountsCookie(res, []);
  else if (params.get("forget") === "1") {
    const session = await getSession();
    if (session) setAccountsCookie(res, withoutAccount(await getAccounts(), session.user.id));
  }
  return res;
}
