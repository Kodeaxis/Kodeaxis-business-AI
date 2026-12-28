import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import type { OrgMembership } from "../lib/types";

type Conversation = { id: string; channel: string; customer_name: string; status: string; last_message_at: string };
type Message = { id: string; sender: string; body: string; created_at: string };

export default function Inbox({ org }: { org: OrgMembership }) {
  const [conversations, setConversations] = useState<Conversation[] | null>(null);
  const [activeId, setActiveId] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [reply, setReply] = useState("");
  const [name, setName] = useState("");
  const [first, setFirst] = useState("");
  const [error, setError] = useState("");

  const loadConversations = useCallback(async () => {
    if (!supabase) return;
    const { data, error: err } = await supabase.from("conversations")
      .select("id,channel,customer_name,status,last_message_at")
      .eq("organization_id", org.organizationId)
      .order("last_message_at", { ascending: false });
    if (err) setError(err.message);
    else { setConversations(data ?? []); if (!activeId && data?.[0]) setActiveId(data[0].id); }
  }, [org.organizationId, activeId]);

  const loadMessages = useCallback(async () => {
    if (!supabase || !activeId) { setMessages([]); return; }
    const { data, error: err } = await supabase.from("messages")
      .select("id,sender,body,created_at").eq("conversation_id", activeId)
      .order("created_at", { ascending: true });
    if (err) setError(err.message); else setMessages(data ?? []);
  }, [activeId]);

  useEffect(() => { loadConversations(); }, [loadConversations]);
  useEffect(() => { loadMessages(); }, [loadMessages]);

  async function createTest(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    const { data, error: err } = await supabase.from("conversations")
      .insert({ organization_id: org.organizationId, channel: "website", customer_name: name.trim() || "Customer", status: "open" })
      .select("id").single();
    if (err) { setError(err.message); return; }
    await supabase.from("messages").insert({
      organization_id: org.organizationId, conversation_id: data.id, sender: "customer", body: first.trim(),
    });
    setName(""); setFirst(""); setActiveId(data.id); loadConversations();
  }

  async function sendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !activeId) return;
    const { error: err } = await supabase.from("messages").insert({
      organization_id: org.organizationId, conversation_id: activeId, sender: "staff", body: reply.trim(),
    });
    if (err) setError(err.message);
    else {
      setReply("");
      await supabase.from("conversations").update({ status: "human", last_message_at: new Date().toISOString() }).eq("id", activeId);
      loadMessages(); loadConversations();
    }
  }

  return (
    <section>
      <p className="eyebrow">{org.organizationName}</p>
      <h1 className="page-title">Inbox</h1>
      <p className="page-sub">Customer conversations. Replying as staff takes over from AI.</p>
      {error && <p className="notice notice-error" role="alert">{error}</p>}
      <div className="inbox-grid">
        <article className="panel">
          <h2>Conversations</h2>
          {conversations === null && <p className="muted">Loading…</p>}
          {conversations?.length === 0 && <p className="muted">No conversations yet.</p>}
          <div className="knowledge-list">
            {(conversations ?? []).map((c) => (
              <button key={c.id} className="btn" onClick={() => setActiveId(c.id)}>
                {c.customer_name} · {c.channel} · {c.status}
              </button>
            ))}
          </div>
          <h2 style={{ marginTop: 24 }}>Test conversation</h2>
          <form onSubmit={createTest}>
            <label className="field">Customer name<input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ram" /></label>
            <label className="field">Customer message<textarea value={first} onChange={(e) => setFirst(e.target.value)} rows={3} required placeholder="Price kati ho?" /></label>
            <button className="btn btn-primary">Add test chat</button>
          </form>
        </article>
        <article className="panel">
          <h2>Thread</h2>
          {!activeId && <p className="muted">Select or add a conversation.</p>}
          <div className="thread">
            {messages.map((m) => (
              <div key={m.id} className={`bubble ${m.sender}`}><small>{m.sender}</small>{m.body}</div>
            ))}
          </div>
          {activeId && (
            <form onSubmit={sendReply}>
              <label className="field">Staff reply<textarea value={reply} onChange={(e) => setReply(e.target.value)} rows={3} required /></label>
              <button className="btn btn-primary">Send reply · take over</button>
            </form>
          )}
        </article>
      </div>
    </section>
  );
}
