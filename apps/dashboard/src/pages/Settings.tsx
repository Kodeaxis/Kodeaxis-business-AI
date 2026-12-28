import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import type { MemberRow, OrgMembership } from "../lib/types";

export default function Settings({ org }: { org: OrgMembership }) {
  const [members, setMembers] = useState<MemberRow[] | null>(null);
  const [error, setError] = useState("");
  const [password, setPassword] = useState("");
  const [pwMsg, setPwMsg] = useState("");

  useEffect(() => {
    let cancelled = false;
    setMembers(null);
    setError("");
    (async () => {
      if (!supabase) return;
      const { data, error: err } = await supabase
        .from("memberships")
        .select("user_id, role, status")
        .eq("organization_id", org.organizationId)
        .order("role");
      if (cancelled) return;
      if (err) setError(err.message);
      else setMembers((data ?? []).map((m) => ({ userId: m.user_id, role: m.role, status: m.status })));
    })();
    return () => { cancelled = true; };
  }, [org.organizationId]);

  return (
    <section>
      <p className="eyebrow">{org.organizationName}</p>
      <h1 className="page-title">Settings</h1>

      <article className="panel">
        <h2>Workspace</h2>
        <dl className="facts">
          <div><dt>Organization</dt><dd>{org.organizationName}</dd></div>
          <div><dt>Your role</dt><dd>{org.role}</dd></div>
          <div><dt>Organization ID</dt><dd className="mono">{org.organizationId}</dd></div>
        </dl>
      </article>

      <article className="panel">
        <h2>Members</h2>
        {error && <p className="notice notice-error" role="alert">Could not load members: {error}</p>}
        {members === null && !error && <p className="muted">Loading members…</p>}
        {members !== null && members.length === 0 && <p className="muted">No members found.</p>}
        {members !== null && members.length > 0 && (
          <ul className="member-list">
            {members.map((m) => (
              <li key={m.userId}>
                <span className="mono">{m.userId.slice(0, 8)}…</span>
                <span className="pill">{m.role}</span>
                <span className="muted">{m.status}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="fineprint">Member names/emails arrive with the profiles table in the next migration.</p>
      </article>

      <article className="panel">
        <h2>Password login</h2>
        <p className="muted">Set a password so you never wait for email login links again.</p>
        <form onSubmit={async (e) => {
          e.preventDefault();
          if (!supabase) return;
          const { error: err } = await supabase.auth.updateUser({ password });
          setPwMsg(err ? err.message : "Password set. Next time sign in with email + password.");
          if (!err) setPassword("");
        }}>
          <label className="field">New password
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required autoComplete="new-password" />
          </label>
          <button className="btn btn-primary">Set password</button>
        </form>
        {pwMsg && <p className="notice notice-ok" role="status">{pwMsg}</p>}
      </article>
    </section>
  );
}
