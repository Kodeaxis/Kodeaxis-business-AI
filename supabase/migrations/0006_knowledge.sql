create table if not exists public.knowledge_documents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  title text not null check (length(trim(title)) >= 2),
  body text not null check (length(trim(body)) >= 10),
  status text not null default 'draft' check (status in ('draft','approved')),
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.knowledge_documents enable row level security;
grant select, insert, update, delete on public.knowledge_documents to authenticated;
drop policy if exists knowledge_select on public.knowledge_documents;
drop policy if exists knowledge_insert on public.knowledge_documents;
drop policy if exists knowledge_update on public.knowledge_documents;
drop policy if exists knowledge_delete on public.knowledge_documents;
create policy knowledge_select on public.knowledge_documents for select to authenticated
  using (organization_id in (select public.current_org_ids()));
create policy knowledge_insert on public.knowledge_documents for insert to authenticated
  with check (organization_id in (select public.current_org_ids()) and created_by = auth.uid());
create policy knowledge_update on public.knowledge_documents for update to authenticated
  using (organization_id in (select public.current_org_ids()))
  with check (organization_id in (select public.current_org_ids()));
create policy knowledge_delete on public.knowledge_documents for delete to authenticated
  using (public.is_org_admin(organization_id));
