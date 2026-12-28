import { useState } from "react";
import { supabase } from "../lib/supabase";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"password" | "signup" | "magic">("password");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setBusy(true); setMessage(""); setIsError(false);
    const cleanEmail = email.trim();
    let error = null;
    if (mode === "password") {
      ({ error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password }));
    } else if (mode === "signup") {
      const result = await supabase.auth.signUp({ email: cleanEmail, password });
      error = result.error;
      if (!error && !result.data.session) {
        setMessage("Account created. If email confirmation is on, confirm from email, then sign in with password.");
      }
    } else {
      ({ error } = await supabase.auth.signInWithOtp({
        email: cleanEmail,
        options: { emailRedirectTo: `${window.location.origin}/` },
      }));
      if (!error) setMessage(`Login link sent to ${cleanEmail}.`);
    }
    setBusy(false);
    if (error) { setIsError(true); setMessage(error.message); }
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="login-title">
        <div className="brand">Kode<span>Axis</span></div>
        <p className="eyebrow">Business AI</p>
        <h1 id="login-title">Welcome back</h1>
        <p className="tagline">Don’t just imagine the future. <strong>Engineer it.</strong></p>
        <div className="row" style={{ marginBottom: 16 }}>
          <button type="button" className="btn" onClick={() => setMode("password")}>Password</button>
          <button type="button" className="btn" onClick={() => setMode("signup")}>Create account</button>
          <button type="button" className="btn" onClick={() => setMode("magic")}>Email link</button>
        </div>
        <form onSubmit={submit}>
          <label className="field">Work email
            <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@business.com" type="email" autoComplete="email" required />
          </label>
          {mode !== "magic" && (
            <label className="field">Password
              <input value={password} onChange={(e) => setPassword(e.target.value)} type="password"
                autoComplete={mode === "signup" ? "new-password" : "current-password"} required minLength={8} />
            </label>
          )}
          <button className="btn btn-primary btn-block" disabled={busy}>
            {busy ? "Please wait…" : mode === "password" ? "Sign in" : mode === "signup" ? "Create account" : "Send login link"}
          </button>
        </form>
        {message && <p className={isError ? "notice notice-error" : "notice notice-ok"} role="status">{message}</p>}
        <p className="fineprint">Password login has no email limit. Use email link only as backup.</p>
      </section>
    </main>
  );
}
