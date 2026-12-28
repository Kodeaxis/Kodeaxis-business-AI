import { useState } from "react";
import { supabase } from "../lib/supabase";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setBusy(true); setMessage(""); setIsError(false);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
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
        <form onSubmit={submit}>
          <label className="field">Work email
            <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@business.com" type="email" autoComplete="email" required />
          </label>
          <label className="field">Password
            <input value={password} onChange={(e) => setPassword(e.target.value)} type="password"
              autoComplete="current-password" required minLength={8} />
          </label>
          <button className="btn btn-primary btn-block" disabled={busy}>
            {busy ? "Please wait…" : "Sign in"}
          </button>
        </form>
        {message && <p className={isError ? "notice notice-error" : "notice notice-ok"} role="status">{message}</p>}
      </section>
    </main>
  );
}
