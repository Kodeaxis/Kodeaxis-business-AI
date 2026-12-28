import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import type { OrgMembership } from "../lib/types";

type Conversation = { id: string; channel: string; customer_name: string; status: string; last_message_at: string };
type Message = { id: string; sender: string; body: string; created_at: string };
type LeadDraft = { name?: string; phone?: string; date?: string; guests?: number };
type AiResult = {
  reply: string;
  source: "llm" | "knowledge" | "handoff" | "booking";
  handoff: boolean;
  leadDraft: LeadDraft;
  leadReady: boolean;
  leadSaved: boolean;
  matchedKnowledgeTitle?: string;
};

const API_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "");

export default function Inbox({ org }: { org: OrgMembership }) {
  const [conversations, setConversations] = useState<Conversation[] | null>(null);
  const [activeId, setActiveId] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [reply, setReply] = useState("");
  const [name, setName] = useState("");
  const [first, setFirst] = useState("");
  const [error, setError] = useState("");
  const [aiMessage, setAiMessage] = useState("");
  const [aiResult, setAiResult] = useState<AiResult | null>(null);
  const [leadDraft, setLeadDraft] = useState<LeadDraft>({});
  const [aiBusy, setAiBusy] = useState(false);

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

  async function askAi(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !API_URL) return;
    setAiBusy(true); setError("");
    try {
      let conversationId = activeId;
      if (!conversationId) {
        const { data, error: err } = await supabase.from("conversations")
          .insert({ organization_id: org.organizationId, channel: "website", customer_name: "AI test customer", status: "open" })
          .select("id").single();
        if (err) throw new Error(err.message);
        conversationId = data.id;
        setActiveId(conversationId);
      }
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error("Session expired. Sign in again.");
      const res = await fetch(`${API_URL}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          organizationId: org.organizationId,
          businessName: org.organizationName,
          conversationId,
          message: aiMessage.trim(),
          leadDraft,
        }),
      });
      const data = (await res.json()) as AiResult & { error?: string };
      if (!res.ok) throw new Error(data.error ?? `API error ${res.status}`);
      setAiResult(data);
      setLeadDraft(data.leadDraft ?? {});
      setAiMessage("");
      loadMessages(); loadConversations();
    } catch (err) {
      setError(err instanceof Error ? err.message : "AI reply failed");
    } finally {
      setAiBusy(false);
    }
  }

  return (
    <section>
      <p className="eyebrow">{org.organizationName}</p>
      <h1 className="page-title">Inbox</h1>
      <p className="page-sub">Customer conversations. Replying as staff takes over from AI.</p>
      {error && <p className="notice notice-error" role="alert">{error}</p>}
      <article className="panel">
        <h2>AI reply test</h2>
        <p className="muted">Ask like a customer — Roman Nepali, Nepali, or English. AI answers only from approved Knowledge.</p>
        {!API_URL && <p className="notice" role="status">Set VITE_API_URL to the deployed API URL to enable the AI reply test.</p>}
        <form onSubmit={askAi}>
          <label className="field">Customer message
            <input value={aiMessage} onChange={(e) => setAiMessage(e.target.value)} required placeholder="Room ko price kati ho?" />
          </label>
          <button className="btn btn-primary" disabled={!API_URL || aiBusy}>{aiBusy ? "AI thinking…" : "Ask AI"}</button>
        </form>
        {aiResult && (
          <div className="knowledge-card" style={{ marginTop: 16 }}>
            <div className="row">
              <span className="pill">source: {aiResult.source}</span>
              {aiResult.handoff && <span className="pill">human handoff</span>}
              {aiResult.leadSaved && <span className="pill">lead saved</span>}
            </div>
            <p>{aiResult.reply}</p>
            {aiResult.matchedKnowledgeTitle && <p className="muted">From knowledge: {aiResult.matchedKnowledgeTitle}</p>}
          </div>
        )}
      </article>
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
