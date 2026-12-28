# KodeAxis Business AI

AI customer-communication platform for businesses in Nepal — built by [KodeAxis](https://kodeaxisnp.com), Kathmandu.

Businesses lose enquiries when nobody replies in time. KodeAxis Business AI gives a business one dashboard for its customer conversations, its knowledge base, and its leads, so replies can be handled fast — in Nepali, Roman Nepali, and English.


## What is built

- **Auth** — password login, magic-link login, and sign-up (Supabase Auth), protected routes, session handling, password change in Settings.
- **Multi-tenant workspaces** — organizations and memberships with owner/admin/staff roles, an organization switcher, and Row Level Security (RLS) policies on every table so one business cannot see another business's data.
- **Knowledge** — add business knowledge as drafts, approve it for AI use, delete it. Stored in Postgres with RLS.
- **Inbox** — conversation list and thread view, staff reply and takeover, manual test chat.
- **Leads** — add leads, list them, and update their status.
- **Overview & Settings** — real member counts and member lists from the database.

## Honest status

This is an actively developed product, not a finished one:

- The dashboard, auth, multi-tenancy, Knowledge, Inbox, and Leads above are real, working code backed by a real Supabase database (migrations `0001`–`0008` in `supabase/migrations/`).
- **AI auto-reply is in development.** Knowledge can be approved for AI use, but the AI reply engine and the website/WhatsApp chat widget are not shipped yet.
- The API (`apps/api`) is currently a small Hono service with health and auth-check endpoints; business logic lives in the dashboard + Supabase today.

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

Never commit a real `.env` file or a Supabase `service_role` key. The dashboard only uses the public anon key, with RLS protecting the data.

## About KodeAxis

KodeAxis is a software company in Kathmandu, Nepal — websites, apps, AI automation, design, and digital marketing for businesses.

- Website: https://kodeaxisnp.com
- Email: tech@kodeaxisnp.com
- WhatsApp: +977 9701854221
