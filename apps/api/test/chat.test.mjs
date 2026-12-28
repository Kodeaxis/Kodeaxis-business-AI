import { test } from "node:test";
import assert from "node:assert/strict";
import { generateReply } from "../src/chat.ts";

const knowledge = [
  {
    title: "Room price",
    body: "Deluxe room price NPR 3,500 per night, breakfast included. Check-in 2 PM, check-out 12 PM.",
  },
  {
    title: "Location and parking",
    body: "We are in Thamel, Kathmandu. Free parking is available for guests.",
  },
];

const base = { businessName: "Demo Hotel", knowledge, history: [] };

test("Roman Nepali price question answers from knowledge (no key)", async () => {
  const r = await generateReply({ ...base, message: "Namaste, room ko price kati ho?" }, {});
  assert.equal(r.source, "knowledge");
  assert.match(r.reply, /3,500/);
  assert.equal(r.handoff, false);
});

test("unknown question hands off honestly, invents nothing", async () => {
  const r = await generateReply({ ...base, message: "Swimming pool cha?" }, {});
  assert.equal(r.source, "handoff");
  assert.equal(r.handoff, true);
  assert.doesNotMatch(r.reply, /3,500|pool cha|yes/i);
});

test("booking flow collects fields and returns a ready lead", async () => {
  let r = await generateReply({ ...base, message: "Bholi room booking garnu paryo, 2 jana" }, {});
  assert.equal(r.source, "booking");
  assert.equal(r.leadReady, false);
  assert.equal(r.leadDraft.date, "bholi");
  assert.equal(r.leadDraft.guests, 2);

  r = await generateReply(
    { ...base, message: "Mero naam Anish Basnet", leadDraft: r.leadDraft },
    {},
  );
  assert.equal(r.leadDraft.name, "Anish Basnet");
  assert.equal(r.leadReady, false);

  r = await generateReply(
    { ...base, message: "9841234567", leadDraft: r.leadDraft },
    {},
  );
  assert.equal(r.leadReady, true);
  assert.equal(r.leadDraft.phone, "9841234567");
  assert.match(r.reply, /request save bhayo/);
  assert.match(r.reply, /confirm/);
});

test("no-key fallback never claims to be AI", async () => {
  const r = await generateReply({ ...base, message: "Parking cha?" }, {});
  assert.equal(r.source, "knowledge");
  assert.match(r.reply, /parking/i);
});

test("with a key, LLM path is used and grounded prompt is sent", async () => {
  let sentBody = null;
  const fakeFetch = async (url, init) => {
    sentBody = JSON.parse(init.body);
    assert.match(url, /chat\/completions$/);
    assert.equal(init.headers.Authorization, "Bearer test-key");
    return {
      ok: true,
      json: async () => ({
        choices: [{ message: { content: "Room ko price NPR 3,500 ho, breakfast sahit." } }],
      }),
    };
  };
  const r = await generateReply(
    { ...base, message: "Room price kati ho?" },
    { OPENAI_API_KEY: "test-key", LLM_MODEL: "test-model" },
    fakeFetch,
  );
  assert.equal(r.source, "llm");
  assert.match(r.reply, /3,500/);
  assert.equal(sentBody.model, "test-model");
  assert.match(sentBody.messages[0].content, /Answer ONLY from the business knowledge/);
  assert.match(sentBody.messages[0].content, /Deluxe room price NPR 3,500/);
});

test("LLM failure falls back to knowledge, not an error to the customer", async () => {
  const failingFetch = async () => ({ ok: false, json: async () => ({}) });
  const r = await generateReply(
    { ...base, message: "Room price kati ho?" },
    { OPENAI_API_KEY: "test-key" },
    failingFetch,
  );
  assert.equal(r.source, "knowledge");
  assert.match(r.reply, /3,500/);
});
