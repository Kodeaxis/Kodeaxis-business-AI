create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (length(trim(name)) >= 2),
  phone text,
  email text,
  note text,
  status text not null default 'new' check (status in ('new','contacted','won','lost')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.leads enable row level security;
grant select, insert, update, delete on public.leads to authenticated;
drop policy if exists leads_all on public.leads;
create policy leads_all on public.leads for all to authenticated
  using (organization_id in (select public.current_org_ids()))
  with check (organization_id in (select public.current_org_ids()));
