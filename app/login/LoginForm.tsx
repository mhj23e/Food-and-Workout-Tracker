"use client";

import { useState, type FormEvent } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { GoogleIcon, RingIcon } from "@/components/icons";

const NOT_INVITED =
  "This app is private to two people, and that email isn’t on the list. Use the email Mark added.";

function friendly(message: string) {
  if (/database error|not.?allowed|signups not allowed/i.test(message)) return NOT_INVITED;
  if (/rate limit|too many|security purposes/i.test(message)) return "Too many tries. Wait a minute, then try again.";
  if (/expired|invalid/i.test(message)) return "That code didn’t work. Check it, or send a new one.";
  return message || "Something went wrong. Try again.";
}

export default function LoginForm({ initialError }: { initialError: string }) {
  const [step, setStep] = useState<"start" | "code">("start");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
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

  async function sendCode(ev: FormEvent) {
    ev.preventDefault();
    const addr = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(addr)) return setError("Enter your email address.");
    setBusy(true);
    setError("");
    const { error } = await supabase.auth.signInWithOtp({ email: addr, options: { shouldCreateUser: true } });
    setBusy(false);
    if (error) return setError(friendly(error.message));
    setEmail(addr);
    setStep("code");
  }

  async function verify(ev: FormEvent) {
    ev.preventDefault();
    const token = code.replace(/\D/g, "");
    if (token.length < 6) return setError("Enter the code from the email.");
    setBusy(true);
    setError("");
    const { error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
    if (error) {
      setBusy(false);
      return setError(friendly(error.message));
    }
    location.replace("/");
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
            <form onSubmit={sendCode} noValidate>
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
                {busy ? "Sending…" : "Email Me a Code"}
              </button>
            </form>
          </>
        ) : (
          <form onSubmit={verify} noValidate>
            <p className="hint" style={{ margin: "0 4px 14px", fontSize: 16 }}>
              We sent a code to <b style={{ color: "var(--ink)" }}>{email}</b>. Enter it here.
            </p>
            <div className="grp">
              <label className="fr full">
                <input
                  className="code num"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={10}
                  placeholder="123456"
                  aria-label="Code"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                  autoFocus
                />
              </label>
            </div>
            <button type="submit" className="btn primary" disabled={busy}>
              {busy ? "Checking…" : "Sign In"}
            </button>
            <button
              type="button"
              className="link"
              onClick={() => {
                setStep("start");
                setCode("");
                setError("");
              }}
            >
              Use a different email
            </button>
          </form>
        )}

        <p className="err" role="alert">{error}</p>
      </div>
    </main>
  );
}
