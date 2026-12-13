import { NextResponse, type NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

/** Google sign-in lands here with a one-time code, which becomes a session cookie. */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const fail = (reason: string) => NextResponse.redirect(new URL(`/login?error=${reason}`, url.origin));

  const errText = `${url.searchParams.get("error") ?? ""} ${url.searchParams.get("error_description") ?? ""}`;
  if (url.searchParams.get("error")) {
    // The invite-only trigger rejects the account; Supabase reports it as a database error.
    return fail(/database error|not.?allowed/i.test(errText) ? "not_invited" : "failed");
  }

  const code = url.searchParams.get("code");
  if (!code) return fail("failed");

  const supabase = await supabaseServer();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return fail(/database error|not.?allowed/i.test(error.message) ? "not_invited" : "failed");

  const next = url.searchParams.get("next");
  const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
  return NextResponse.redirect(new URL(safeNext, url.origin));
}
