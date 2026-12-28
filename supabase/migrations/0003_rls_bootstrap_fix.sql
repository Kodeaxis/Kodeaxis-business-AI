-- Upgrade from first 0002 run: drop old policies, apply bootstrap-safe RLS.
drop policy if exists org_select on organizations;
drop policy if exists membership_select on memberships;
drop policy if exists membership_insert on memberships;
-- RLS policies: tenant isolation + first-organization bootstrap.
-- Run after 0001_foundation.sql in the Supabase SQL editor.

-- Helper must be SECURITY DEFINER: policies on memberships that query
-- memberships through a SECURITY INVOKER function recurse infinitely.
-- It only returns the caller's own active organization ids.
create or replace function public.current_org_ids()
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select organization_id
  from public.memberships
  where user_id = auth.uid() and status = 'active';
$$;

create or replace function public.is_org_admin(org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.memberships
    where organization_id = org_id
      and user_id = auth.uid()
      and status = 'active'
      and role in ('owner', 'admin')
  );
$$;

-- SECURITY DEFINER on purpose: under RLS an outsider cannot see an
-- organization's memberships, so a plain NOT EXISTS check would wrongly
-- pass and let anyone claim ownership of an existing organization.
create or replace function public.org_has_members(org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.memberships where organization_id = org_id
  );
$$;

-- Organizations -------------------------------------------------------------
create policy org_select on organizations
  for select to authenticated
  using (id in (select public.current_org_ids()));

-- Any signed-in user may create an organization; create_organization()
-- below adds their owner membership in the same transaction.
create policy org_insert on organizations
  for insert to authenticated
  with check (true);

create policy org_update on organizations
  for update to authenticated
  using (public.is_org_admin(id))
  with check (public.is_org_admin(id));

-- Memberships ---------------------------------------------------------------
create policy membership_select on memberships
  for select to authenticated
  using (
    user_id = auth.uid()
    or organization_id in (select public.current_org_ids())
  );

-- Insert allowed for org owner/admin (invites), or for the very first
-- member claiming ownership of a brand-new organization (bootstrap).
-- The bootstrap branch cannot be used to join an existing organization:
-- it requires the organization to have zero memberships.
create policy membership_insert on memberships
  for insert to authenticated
  with check (
    public.is_org_admin(organization_id)
    or (
      user_id = auth.uid()
      and role = 'owner'
      and status = 'active'
      and not public.org_has_members(organization_id)
    )
  );

create policy membership_update on memberships
  for update to authenticated
  using (public.is_org_admin(organization_id))
  with check (public.is_org_admin(organization_id));

create policy membership_delete on memberships
  for delete to authenticated
  using (public.is_org_admin(organization_id));

-- Atomic workspace creation (decision #27: RPC, SECURITY INVOKER).
-- RLS above still applies to both inserts.
create or replace function public.create_organization(org_name text)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  new_org_id uuid;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  if length(trim(org_name)) < 2 then
    raise exception 'organization name too short';
  end if;
  insert into public.organizations (name) values (trim(org_name))
  returning id into new_org_id;
  insert into public.memberships (organization_id, user_id, role, status)
  values (new_org_id, auth.uid(), 'owner', 'active');
  return new_org_id;
end;
$$;

revoke all on function public.create_organization(text) from public;
grant execute on function public.create_organization(text) to authenticated;
