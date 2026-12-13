"use client";

import { useState, type FormEvent } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { GoogleIcon, RingIcon } from "@/components/icons";

const NOT_INVITED =
  "This app is private to two people, and that email isn’t on the list. Use the email Mark added.";

function friendly(message: string) {
  if (/database error|not.?allowed|signups not allowed/i.test(message)) return NOT_INVITED;
  if (/rate limit|too many|security purposes/i.test(message)) return "Too many tries. Wait a minute, then try again.";
  if (/expired|invalid/i.test(message)) return "That link has expired. Send a new one.";
  return message || "Something went wrong. Try again.";
}

export default function LoginForm({ initialError }: { initialError: string }) {
  const [step, setStep] = useState<"start" | "sent">("start");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initialError);

  const supabase = supabaseBrowser();

  async function google() {
    setBusy(true);
    setError("");
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${location.origin}/auth/callback`, queryParams: { prompt: "select_account" } },
    });
    if (error) {
      setError(friendly(error.message));
      setBusy(false);
    }
  }

  async function sendLink(ev: FormEvent) {
    ev.preventDefault();
    const addr = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(addr)) return setError("Enter your email address.");
    setBusy(true);
    setError("");
    const { error } = await supabase.auth.signInWithOtp({
      email: addr,
      options: { shouldCreateUser: true, emailRedirectTo: `${location.origin}/auth/callback` },
    });
    setBusy(false);
    if (error) return setError(friendly(error.message));
    setEmail(addr);
    setStep("sent");
  }

  return (
    <main className="auth">
      <div className="auth-box">
        <div className="auth-logo" style={{ color: "var(--acc)" }}>
          <RingIcon size={52} />
        </div>
        <h1>Food &amp; Fitness</h1>
        <p className="sub">Log meals and workouts together.</p>

        {step === "start" ? (
          <>
            <button type="button" className="btn plain" onClick={google} disabled={busy}>
              <GoogleIcon />
              Continue with Google
            </button>
            <div className="or">or</div>
            <form onSubmit={sendLink} noValidate>
              <div className="grp">
                <label className="fr full">
                  <input
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    placeholder="Email address"
                    aria-label="Email address"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </label>
              </div>
              <button type="submit" className="btn primary" disabled={busy}>
                {busy ? "Sending…" : "Email Me a Sign-In Link"}
              </button>
            </form>
          </>
        ) : (
          <div>
            <p className="hint" style={{ margin: "0 4px 14px", fontSize: 16 }}>
              We sent a sign-in link to <b style={{ color: "var(--ink)" }}>{email}</b>. Open it on this device, in this
              browser.
            </p>
            <button
              type="button"
              className="link"
              onClick={() => {
                setStep("start");
                setError("");
              }}
            >
              Use a different email
            </button>
          </div>
        )}

        <p className="err" role="alert">{error}</p>
      </div>
    </main>
  );
}
