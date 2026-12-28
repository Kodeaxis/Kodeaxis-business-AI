/**
 * KodeAxis Business AI — chat reply engine.
 *
 * Real behaviour, no fake AI:
 * - With an LLM key in env, replies come from the model, grounded ONLY in the
 *   business's approved knowledge documents.
 * - Without a key, replies come from keyword matching against that same
 *   knowledge, or an honest human-handoff message. The `source` field always
 *   says which path produced the reply.
 * - Booking intent collects name / phone / date / guests and returns a lead
 *   draft. A booking is a REQUEST only — a human confirms it.
 */

export interface KnowledgeDoc {
  title: string;
  body: string;
}

export interface HistoryMessage {
  sender: "customer" | "ai" | "staff";
  body: string;
}

export interface LeadDraft {
  name?: string;
  phone?: string;
  date?: string;
  guests?: number;
}

export interface ChatInput {
  businessName: string;
  knowledge: KnowledgeDoc[];
  history: HistoryMessage[];
  message: string;
  leadDraft?: LeadDraft;
}

export type ReplySource = "llm" | "knowledge" | "handoff" | "booking";

export interface ChatResult {
  reply: string;
  source: ReplySource;
  handoff: boolean;
  leadDraft: LeadDraft;
  leadReady: boolean;
  matchedKnowledgeTitle?: string;
}

export interface LlmEnv {
  OPENAI_API_KEY?: string;
  LLM_MODEL?: string;
  OPENAI_MODEL?: string;
  LLM_BASE_URL?: string;
}

type Lang = "roman" | "nepali" | "english";

export function detectLanguage(text: string): Lang {
  if (/[\u0900-\u097F]/.test(text)) return "nepali";
  if (!/[A-Za-z]/.test(text)) return "roman"; // e.g. a phone number alone
  const romanWords =
    /\b(cha|chaina|kati|ho|bholi|aaja|namaste|dhanyabad|garnu|parcha|milcha|room|price|booking|jana|mero|naam|phone|number|huncha|sodhnu|kina|kasari|kata|kahile)\b/i;
  return romanWords.test(text) ? "roman" : "english";
}

const HANDOFF: Record<Lang, string> = {
  roman:
    "Yo kura ma sanga ahile pakka jankari chaina. Hamro team le chadai jawaf dincha hai, dhanyabad!",
  nepali:
    "यसबारे मसँग अहिले पक्का जानकारी छैन। हाम्रो टिमले चाँडै जवाफ दिन्छ है, धन्यवाद!",
  english:
    "I don't have confirmed information about that yet. Our team will reply shortly — thank you!",
};

// ---------- knowledge keyword matching (no-key fallback) ----------

const STOPWORDS = new Set([
  "the", "a", "an", "is", "are", "do", "does", "you", "have", "what", "how",
  "much", "many", "please", "cha", "chaina", "ho", "kati", "ma", "ra", "ko",
  "lai", "bhane", "garnu", "parcha", "huncha", "milcha", "kasto", "kun",
]);

const SYNONYMS: Record<string, string[]> = {
  price: ["price", "cost", "rate", "kati", "charge", "fee", "paisa", "mulya", "रकम", "मूल्य"],
  room: ["room", "kotha", "bed", "stay", "basne", "कोठा"],
  booking: ["book", "booking", "reserve", "reservation", "order"],
  time: ["time", "hour", "hours", "open", "close", "khulcha", "banda", "samaya", "समय"],
  location: ["location", "address", "where", "kata", "thau", "ठेगाना"],
  delivery: ["delivery", "deliver", "pathaune", "puryaune"],
  wifi: ["wifi", "internet"],
  parking: ["parking", "park"],
  breakfast: ["breakfast", "khaja", "bihana"],
  pickup: ["pickup", "airport"],
};

function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9\u0900-\u097F]+/)
    .filter((t) => t.length > 1 && !STOPWORDS.has(t));
}

function expandTokens(list: string[]): Set<string> {
  const out = new Set(list);
  for (const [key, words] of Object.entries(SYNONYMS)) {
    if (words.some((w) => out.has(w))) {
      out.add(key);
      for (const w of words) out.add(w);
    }
  }
  return out;
}

export function matchKnowledge(
  message: string,
  knowledge: KnowledgeDoc[],
): { doc: KnowledgeDoc; score: number } | null {
  const query = expandTokens(tokens(message));
  if (query.size === 0) return null;
  let best: { doc: KnowledgeDoc; score: number } | null = null;
  for (const doc of knowledge) {
    const docTokens = expandTokens(tokens(`${doc.title} ${doc.body}`));
    let score = 0;
    for (const t of query) if (docTokens.has(t)) score += 1;
    if (!best || score > best.score) best = { doc, score };
  }
  // Require at least one real overlap; a single generic word is not enough
  // unless the question itself was short.
  if (!best || best.score === 0) return null;
  if (best.score === 1 && query.size > 3) return null;
  return best;
}

// ---------- booking / lead capture ----------

const BOOKING_WORDS =
  /\b(book|booking|reserve|reservation|order|room chahiyo|basna|basne|table|appointment)\b/i;

export function extractLeadFields(message: string, draft: LeadDraft): LeadDraft {
  const next: LeadDraft = { ...draft };
  const phone = message.match(/(?:\+?977[\s-]?)?(9[678]\d{8})\b/);
  if (phone) next.phone = phone[1];

  const guests =
    message.match(/(\d+)\s*(jana|guest|guests|people|person|pax|जना)/i) ??
    message.match(/(jana|guest|guests)\s*[:\-]?\s*(\d+)/i);
  if (guests) {
    const n = Number(guests[1]) || Number(guests[2]);
    if (n > 0 && n < 100) next.guests = n;
  }

  const dateWord = message.match(
    /\b(bholi|aaja|parsi|tomorrow|today|भोलि|आज|पर्सि)\b/i,
  );
  const dateNum = message.match(/\b(\d{4}-\d{2}-\d{2}|\d{1,2}[\/-]\d{1,2}(?:[\/-]\d{2,4})?)\b/);
  if (dateNum) next.date = dateNum[1];
  else if (dateWord) next.date = dateWord[1].toLowerCase();

  const nameMatch =
    message.match(/(?:mero naam|my name is|name is|naam)\s*[:\-]?\s*([A-Za-z\u0900-\u097F]+(?:\s+[A-Za-z\u0900-\u097F]+){0,2})/i) ??
    message.match(/^([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})$/);
  if (nameMatch && !next.name) {
    const candidate = nameMatch[1].trim();
    if (!BOOKING_WORDS.test(candidate) && candidate.length >= 2) next.name = candidate;
  }
  return next;
}

function bookingReply(lang: Lang, draft: LeadDraft): { reply: string; ready: boolean } {
  const missing: string[] = [];
  if (!draft.date) missing.push(lang === "english" ? "which date" : "kun date ma");
  if (!draft.guests) missing.push(lang === "english" ? "how many guests" : "kati jana");
  if (!draft.name) missing.push(lang === "english" ? "your name" : "tapainko naam");
  if (!draft.phone) missing.push(lang === "english" ? "your phone number" : "phone number");

  if (missing.length === 0) {
    return {
      ready: true,
      reply:
        lang === "english"
          ? `Thank you, ${draft.name}. Your booking request for ${draft.date} (${draft.guests} guest${draft.guests === 1 ? "" : "s"}) is saved. Our team will call ${draft.phone} to confirm — the booking is confirmed only after that call.`
          : `Dhanyabad ${draft.name} ji. ${draft.date} ko lagi ${draft.guests} jana ko booking request save bhayo. Hamro team le ${draft.phone} ma call garera confirm garcha — call pachhi matra booking pakka huncha hai.`,
    };
  }
  const ask = missing[0];
  return {
    ready: false,
    reply:
      lang === "english"
        ? `Sure, I can take a booking request. Please tell me ${ask}.`
        : `Huncha, booking request linchu. ${ask[0].toUpperCase()}${ask.slice(1)} bhannus na.`,
  };
}

function isBookingFlow(input: ChatInput, previousDraft: LeadDraft): boolean {
  if (BOOKING_WORDS.test(input.message)) return true;
  // Continue while a booking was already being collected — including the
  // message that completes the last missing field.
  const wasCollecting = Boolean(
    previousDraft.date || previousDraft.guests || previousDraft.name || previousDraft.phone,
  );
  const wasComplete = Boolean(
    previousDraft.date && previousDraft.guests && previousDraft.name && previousDraft.phone,
  );
  return wasCollecting && !wasComplete;
}

// ---------- LLM path ----------

export function buildSystemPrompt(businessName: string, knowledge: KnowledgeDoc[]): string {
  const kb = knowledge.length
    ? knowledge.map((d) => `## ${d.title}\n${d.body}`).join("\n\n")
    : "(No approved knowledge yet.)";
  return [
    `You are the customer assistant for ${businessName}, a business in Nepal.`,
    "Reply in the customer's language: Roman Nepali, Nepali (Devanagari), or English. Keep replies short, friendly, and clear.",
    "Answer ONLY from the business knowledge below. Never invent prices, availability, timings, or services.",
    "If the knowledge does not answer the question, say you don't have confirmed information and that the team will reply shortly. Do not guess.",
    "A booking is only a request: never say a booking is confirmed. A human confirms by phone.",
    "",
    "# Business knowledge (approved)",
    kb,
  ].join("\n");
}

type FetchFn = typeof fetch;

async function llmReply(
  input: ChatInput,
  env: LlmEnv,
  fetchFn: FetchFn,
): Promise<string | null> {
  const key = env.OPENAI_API_KEY?.trim();
  if (!key) return null;
  const base = (env.LLM_BASE_URL?.trim() || "https://api.openai.com/v1").replace(/\/$/, "");
  const model = env.LLM_MODEL?.trim() || env.OPENAI_MODEL?.trim() || "gpt-4o-mini";
  const history = input.history.slice(-10).map((m) => ({
    role: m.sender === "customer" ? "user" : "assistant",
    content: m.body,
  }));
  try {
    const res = await fetchFn(`${base}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.3,
        max_tokens: 300,
        messages: [
          { role: "system", content: buildSystemPrompt(input.businessName, input.knowledge) },
          ...history,
          { role: "user", content: input.message },
        ],
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const text = data.choices?.[0]?.message?.content?.trim();
    return text ? text : null;
  } catch {
    return null;
  }
}

// ---------- main entry ----------

export async function generateReply(
  input: ChatInput,
  env: LlmEnv = {},
  fetchFn: FetchFn = fetch,
): Promise<ChatResult> {
  const lang = detectLanguage(input.message);
  const draft = extractLeadFields(input.message, input.leadDraft ?? {});

  if (isBookingFlow(input, input.leadDraft ?? {})) {
    const { reply, ready } = bookingReply(lang, draft);
    return { reply, source: "booking", handoff: false, leadDraft: draft, leadReady: ready };
  }

  const fromLlm = await llmReply(input, env, fetchFn);
  if (fromLlm) {
    return { reply: fromLlm, source: "llm", handoff: false, leadDraft: draft, leadReady: false };
  }

  const matched = matchKnowledge(input.message, input.knowledge);
  if (matched) {
    const body = matched.doc.body.trim();
    return {
      reply: body.length > 600 ? `${body.slice(0, 600)}…` : body,
      source: "knowledge",
      handoff: false,
      leadDraft: draft,
      leadReady: false,
      matchedKnowledgeTitle: matched.doc.title,
    };
  }

  return { reply: HANDOFF[lang], source: "handoff", handoff: true, leadDraft: draft, leadReady: false };
}
