# KodeAxis Business AI

AI customer-communication platform for businesses in Nepal — built by [KodeAxis](https://kodeaxisnp.com), Kathmandu.

Businesses lose enquiries when nobody replies in time. KodeAxis Business AI gives a business one dashboard for its customer conversations, its knowledge base, and its leads, so replies can be handled fast — in Nepali, Roman Nepali, and English.


## What is built

- **Auth** — password login, magic-link login, and sign-up (Supabase Auth), protected routes, session handling, password change in Settings.
- **Multi-tenant workspaces** — organizations and memberships with owner/admin/staff roles, an organization switcher, and Row Level Security (RLS) policies on every table so one business cannot see another business's data.
- **Knowledge** — add business knowledge as drafts, approve it for AI use, delete it. Stored in Postgres with RLS.
- **Inbox** — conversation list and thread view, staff reply and takeover, and an AI reply test chat wired to the real `/api/chat` endpoint (shows reply source and human-handoff state).
- **AI reply engine** — `POST /api/chat` answers customer messages in Roman Nepali, Nepali, or English, grounded only in the business's **approved** Knowledge. With an LLM key in the Worker env it calls an OpenAI-compatible model; without a key it answers by knowledge matching or hands off to a human — the response `source` field (`llm` / `knowledge` / `handoff` / `booking`) always says which. Booking intent collects name, phone, date, and guests and saves a lead; a booking is a request only, a human confirms by phone.
- **Leads** — add leads, list them, and update their status.
- **Overview & Settings** — real member counts and member lists from the database.

## Honest status

This is an actively developed product, not a finished one:

- The dashboard, auth, multi-tenancy, Knowledge, Inbox, and Leads above are real, working code backed by a real Supabase database (migrations `0001`–`0008` in `supabase/migrations/`).
- **AI auto-reply engine is built and tested** (`apps/api/src/chat.ts`, tests in `apps/api/test/`), but not deployed yet: it needs the API Worker deployed with Supabase env vars, and an LLM key for model replies (without a key it still answers from approved Knowledge or hands off honestly).
- The website/WhatsApp chat widget for end customers is not shipped yet; today the AI is exercised from the dashboard Inbox test chat.
- The API (`apps/api`) is a Hono service on Cloudflare Workers: `/health`, `/api/me`, and `POST /api/chat`. It uses the caller's Supabase JWT with Row Level Security — no service-role key.

## Stack

- **Dashboard:** React 19, TypeScript, Vite
- **Database & auth:** Supabase (Postgres, Auth, Row Level Security)
- **API:** Hono on Cloudflare Workers
- **Hosting target:** Cloudflare

## Run it locally

```bash
npm install
cp apps/dashboard/.env.example apps/dashboard/.env
# Fill in your own Supabase project URL and anon key in apps/dashboard/.env
npm run dev
```

Database schema: apply the SQL files in `supabase/migrations/` to your Supabase project in order (`0001` to `0008`).

AI reply tests:

```bash
npm run test -w @aitech/api
```

API Worker env (Cloudflare dashboard → Worker → Settings → Variables and Secrets; never commit real values): `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and optionally `OPENAI_API_KEY` + `LLM_MODEL` (default `gpt-4o-mini`) + `LLM_BASE_URL` for any OpenAI-compatible provider. Dashboard env: `VITE_API_URL` points at the deployed Worker.

Never commit a real `.env` file or a Supabase `service_role` key. The dashboard only uses the public anon key, with RLS protecting the data.

## About KodeAxis

KodeAxis is a software company in Kathmandu, Nepal — websites, apps, AI automation, design, and digital marketing for businesses.

- Website: https://kodeaxisnp.com
- Email: tech@kodeaxisnp.com
- WhatsApp: +977 9701854221
