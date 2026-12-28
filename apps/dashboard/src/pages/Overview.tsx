import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import type { OrgMembership } from "../lib/types";

export default function Overview({ org }: { org: OrgMembership }) {
  const [memberCount, setMemberCount] = useState<number | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setMemberCount(null);
    setError("");
    (async () => {
      if (!supabase) return;
      const { count, error: err } = await supabase
        .from("memberships")
        .select("user_id", { count: "exact", head: true })
        .eq("organization_id", org.organizationId)
        .eq("status", "active");
      if (cancelled) return;
      if (err) setError(err.message);
      else setMemberCount(count ?? 0);
    })();
    return () => { cancelled = true; };
  }, [org.organizationId]);

  return (
    <section>
      <p className="eyebrow">{org.organizationName}</p>
      <h1 className="page-title">Overview</h1>
      <p className="page-sub">Real workspace data only — no sample numbers.</p>

      {error && <p className="notice notice-error" role="alert">Could not load workspace data: {error}</p>}

      <div className="kpis">
        <article className="kpi">
          <span>Active members</span>
          <b>{memberCount === null ? "…" : memberCount}</b>
          <small>People with access to this organization</small>
        </article>
        <article className="kpi">
          <span>Your role</span>
          <b className="kpi-word">{org.role}</b>
          <small>{org.role === "owner" ? "Full control of this workspace" : "Access set by the workspace owner"}</small>
        </article>
        <article className="kpi">
          <span>Channels</span>
          <b className="kpi-word">Not connected</b>
          <small>Connect WhatsApp / Messenger / website chat to start receiving conversations</small>
        </article>
      </div>

      <article className="panel">
        <h2>Setup checklist</h2>
        <ol className="checklist">
          <li className="done">Organization created</li>
          <li>Add business knowledge (services, prices, FAQs)</li>
          <li>Connect a customer channel</li>
          <li>Invite staff and set takeover rules</li>
        </ol>
      </article>
    </section>
  );
}
