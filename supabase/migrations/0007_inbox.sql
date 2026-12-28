create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  channel text not null default 'website' check (channel in ('website','whatsapp','messenger')),
  customer_name text not null default 'Customer',
  customer_contact text,
  status text not null default 'open' check (status in ('open','human','closed')),
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender text not null check (sender in ('customer','ai','staff')),
  body text not null check (length(trim(body)) >= 1),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
grant select, insert, update, delete on public.conversations to authenticated;
grant select, insert, update, delete on public.messages to authenticated;
drop policy if exists conversations_all on public.conversations;
drop policy if exists messages_all on public.messages;
create policy conversations_all on public.conversations for all to authenticated
  using (organization_id in (select public.current_org_ids()))
  with check (organization_id in (select public.current_org_ids()));
create policy messages_all on public.messages for all to authenticated
  using (organization_id in (select public.current_org_ids()))
  with check (organization_id in (select public.current_org_ids()));
