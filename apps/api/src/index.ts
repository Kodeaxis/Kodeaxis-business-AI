import { Hono } from "hono";
import { cors } from "hono/cors";
import { generateReply, type HistoryMessage, type KnowledgeDoc, type LeadDraft } from "./chat";

type Bindings = {
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
  /** Optional. Without it the API answers from knowledge matching / handoff. */
  OPENAI_API_KEY?: string;
  LLM_MODEL?: string;
  OPENAI_MODEL?: string;
  LLM_BASE_URL?: string;
};

const app = new Hono<{ Bindings: Bindings }>();
app.use("*", cors());

app.get("/health", (c) =>
  c.json({
    ok: true,
    service: "kodeaxis-business-ai-api",
    aiReply: c.env.OPENAI_API_KEY ? "llm" : "knowledge-fallback",
  }),
);

app.get("/api/me", async (c) => {
  const auth = c.req.header("Authorization");
  if (!auth) return c.json({ error: "unauthorized" }, 401);
  return c.json({ ok: true });
});

interface ChatRequest {
  organizationId: string;
  businessName?: string;
  conversationId?: string;
  message: string;
  leadDraft?: LeadDraft;
}

/**
 * POST /api/chat — real AI reply for one customer message.
 *
 * Auth: the caller's Supabase JWT (Authorization: Bearer …). Knowledge,
 * history, message storage, and lead saving all go through PostgREST with
 * that JWT, so Row Level Security decides what this user may touch. The API
 * never uses a service-role key.
 */
app.post("/api/chat", async (c) => {
  const supabaseUrl = c.env.SUPABASE_URL?.replace(/\/$/, "");
  const anonKey = c.env.SUPABASE_ANON_KEY;
  if (!supabaseUrl || !anonKey) {
    return c.json({ error: "API not configured: SUPABASE_URL / SUPABASE_ANON_KEY missing" }, 503);
  }
  const auth = c.req.header("Authorization");
  if (!auth?.startsWith("Bearer ")) return c.json({ error: "unauthorized" }, 401);

  let body: ChatRequest;
  try {
    body = (await c.req.json()) as ChatRequest;
  } catch {
    return c.json({ error: "invalid JSON body" }, 400);
  }
  if (!body.organizationId || !body.message?.trim()) {
    return c.json({ error: "organizationId and message are required" }, 400);
  }

  const rest = (path: string, init: RequestInit = {}) =>
    fetch(`${supabaseUrl}/rest/v1/${path}`, {
      ...init,
      headers: {
        apikey: anonKey,
        Authorization: auth,
        "Content-Type": "application/json",
        ...(init.headers ?? {}),
      },
    });

  const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: { apikey: anonKey, Authorization: auth },
  });
  if (!userRes.ok) return c.json({ error: "unauthorized" }, 401);

  const kbRes = await rest(
    `knowledge_documents?select=title,body&organization_id=eq.${body.organizationId}&status=eq.approved&order=updated_at.desc&limit=50`,
  );
  if (!kbRes.ok) return c.json({ error: "could not load knowledge" }, 502);
  const knowledge = (await kbRes.json()) as KnowledgeDoc[];

  let history: HistoryMessage[] = [];
  if (body.conversationId) {
    const histRes = await rest(
      `messages?select=sender,body&conversation_id=eq.${body.conversationId}&order=created_at.asc&limit=20`,
    );
    if (histRes.ok) history = (await histRes.json()) as HistoryMessage[];
  }

  const result = await generateReply(
    {
      businessName: body.businessName?.trim() || "the business",
      knowledge,
      history,
      message: body.message.trim(),
      leadDraft: body.leadDraft,
    },
    c.env,
  );

  let leadSaved = false;
  if (body.conversationId) {
    await rest("messages", {
      method: "POST",
      body: JSON.stringify([
        {
          organization_id: body.organizationId,
          conversation_id: body.conversationId,
          sender: "customer",
          body: body.message.trim(),
        },
        {
          organization_id: body.organizationId,
          conversation_id: body.conversationId,
          sender: "ai",
          body: result.reply,
        },
      ]),
    });
    await rest(`conversations?id=eq.${body.conversationId}`, {
      method: "PATCH",
      body: JSON.stringify({
        status: result.handoff ? "human" : "open",
        last_message_at: new Date().toISOString(),
      }),
    });
  }

  if (result.leadReady && result.leadDraft.name && result.leadDraft.phone) {
    const note = `Booking request via AI chat — date: ${result.leadDraft.date ?? "?"}, guests: ${result.leadDraft.guests ?? "?"}${body.conversationId ? `, conversation: ${body.conversationId}` : ""}`;
    let duplicate = false;
    if (body.conversationId) {
      const existing = await rest(
        `leads?select=id&organization_id=eq.${body.organizationId}&note=ilike.*${body.conversationId}*&limit=1`,
      );
      if (existing.ok) duplicate = ((await existing.json()) as unknown[]).length > 0;
    }
    if (!duplicate) {
      const leadRes = await rest("leads", {
        method: "POST",
        body: JSON.stringify({
          organization_id: body.organizationId,
          name: result.leadDraft.name,
          phone: result.leadDraft.phone,
          note,
        }),
      });
      leadSaved = leadRes.ok;
    } else {
      leadSaved = true;
    }
  }

  return c.json({ ...result, leadSaved });
});

export default app;
