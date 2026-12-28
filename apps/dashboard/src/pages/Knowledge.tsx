import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import type { OrgMembership } from "../lib/types";

type Doc = { id: string; title: string; body: string; status: "draft" | "approved"; updated_at: string };

export default function Knowledge({ org }: { org: OrgMembership }) {
  const [docs, setDocs] = useState<Doc[] | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!supabase) return;
    const { data, error: err } = await supabase
      .from("knowledge_documents")
      .select("id,title,body,status,updated_at")
      .eq("organization_id", org.organizationId)
      .order("updated_at", { ascending: false });
    if (err) setError(err.message);
    else setDocs(data ?? []);
  }, [org.organizationId]);

  useEffect(() => { setDocs(null); setError(""); load(); }, [load]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setSaving(true); setError(""); setOk("");
    const { error: err } = await supabase.from("knowledge_documents").insert({
      organization_id: org.organizationId, title: title.trim(), body: body.trim(), status: "draft",
    });
    setSaving(false);
    if (err) setError(err.message);
    else { setTitle(""); setBody(""); setOk("Saved as draft. Approve it when ready for AI."); load(); }
  }

  async function toggle(doc: Doc) {
    if (!supabase) return;
    const next = doc.status === "approved" ? "draft" : "approved";
    const { error: err } = await supabase.from("knowledge_documents")
      .update({ status: next, updated_at: new Date().toISOString() }).eq("id", doc.id);
    if (err) setError(err.message); else load();
  }

  async function remove(doc: Doc) {
    if (!supabase || !confirm(`Delete "${doc.title}"?`)) return;
    const { error: err } = await supabase.from("knowledge_documents").delete().eq("id", doc.id);
    if (err) setError(err.message); else load();
  }

  return (
    <section>
      <p className="eyebrow">{org.organizationName}</p>
      <h1 className="page-title">Knowledge</h1>
      <p className="page-sub">AI answers only from approved knowledge. Drafts stay private to your team.</p>

      <article className="panel">
        <h2>Add knowledge</h2>
        <form onSubmit={add}>
          <label className="field">Title
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Opening hours, prices, delivery area…" required minLength={2} />
          </label>
          <label className="field">Details
            <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={6} required minLength={10}
              placeholder="Write exactly what customers should be told. Nepali, English, or Roman Nepali." />
          </label>
          <button className="btn btn-primary" disabled={saving}>{saving ? "Saving…" : "Save draft"}</button>
        </form>
        {ok && <p className="notice notice-ok" role="status">{ok}</p>}
        {error && <p className="notice notice-error" role="alert">{error}</p>}
      </article>

      <article className="panel">
        <h2>Your knowledge</h2>
        {docs === null && !error && <p className="muted">Loading…</p>}
        {docs !== null && docs.length === 0 && <p className="muted">No knowledge yet. Add your first item above.</p>}
        <div className="knowledge-list">
          {(docs ?? []).map((doc) => (
            <div className="knowledge-card" key={doc.id}>
              <div className="row"><h3>{doc.title}</h3><span className="pill">{doc.status}</span></div>
              <p>{doc.body}</p>
              <div className="row">
                <button className="btn" onClick={() => toggle(doc)}>{doc.status === "approved" ? "Move to draft" : "Approve for AI"}</button>
                <button className="btn btn-ghost" onClick={() => remove(doc)}>Delete</button>
              </div>
            </div>
          ))}
        </div>
      </article>
    </section>
  );
}
