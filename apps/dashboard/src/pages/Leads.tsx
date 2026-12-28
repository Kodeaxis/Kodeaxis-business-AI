import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import type { OrgMembership } from "../lib/types";

type Lead = { id: string; name: string; phone: string | null; email: string | null; note: string | null; status: string };

export default function Leads({ org }: { org: OrgMembership }) {
  const [leads, setLeads] = useState<Lead[] | null>(null);
  const [name, setName] = useState(""); const [phone, setPhone] = useState("");
  const [email, setEmail] = useState(""); const [note, setNote] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!supabase) return;
    const { data, error: err } = await supabase.from("leads")
      .select("id,name,phone,email,note,status").eq("organization_id", org.organizationId)
      .order("created_at", { ascending: false });
    if (err) setError(err.message); else setLeads(data ?? []);
  }, [org.organizationId]);

  useEffect(() => { load(); }, [load]);

  async function add(e: React.FormEvent) {
    e.preventDefault(); if (!supabase) return;
    const { error: err } = await supabase.from("leads").insert({
      organization_id: org.organizationId, name: name.trim(),
      phone: phone.trim() || null, email: email.trim() || null, note: note.trim() || null,
    });
    if (err) setError(err.message);
    else { setName(""); setPhone(""); setEmail(""); setNote(""); load(); }
  }

  async function setStatus(lead: Lead, status: string) {
    if (!supabase) return;
    const { error: err } = await supabase.from("leads")
      .update({ status, updated_at: new Date().toISOString() }).eq("id", lead.id);
    if (err) setError(err.message); else load();
  }

  return (
    <section>
      <p className="eyebrow">{org.organizationName}</p>
      <h1 className="page-title">Leads</h1>
      <p className="page-sub">Captured enquiries for follow-up.</p>
      {error && <p className="notice notice-error" role="alert">{error}</p>}
      <article className="panel">
        <h2>Add lead</h2>
        <form onSubmit={add}>
          <label className="field">Name<input value={name} onChange={(e) => setName(e.target.value)} required minLength={2} /></label>
          <label className="field">Phone<input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="98…" /></label>
          <label className="field">Email<input value={email} onChange={(e) => setEmail(e.target.value)} type="email" /></label>
          <label className="field">Note<textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} /></label>
          <button className="btn btn-primary">Save lead</button>
        </form>
      </article>
      <article className="panel">
        <h2>All leads</h2>
        {leads === null && <p className="muted">Loading…</p>}
        {leads?.length === 0 && <p className="muted">No leads yet.</p>}
        <div className="knowledge-list">
          {(leads ?? []).map((lead) => (
            <div className="knowledge-card" key={lead.id}>
              <div className="row"><h3>{lead.name}</h3><span className="pill">{lead.status}</span></div>
              <p>{[lead.phone, lead.email, lead.note].filter(Boolean).join(" · ")}</p>
              <div className="row">
                {["new", "contacted", "won", "lost"].map((s) => (
                  <button key={s} className="btn" onClick={() => setStatus(lead, s)}>{s}</button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </article>
    </section>
  );
}
