-- RETURNING id on organizations insert must pass SELECT policy, but the
-- creator is not a member yet. SECURITY DEFINER RPC with auth check fixes
-- bootstrap while keeping owner membership atomic.
create or replace function public.create_organization(org_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare new_org_id uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if length(trim(org_name)) < 2 then raise exception 'organization name too short'; end if;
  insert into public.organizations (name) values (trim(org_name)) returning id into new_org_id;
  insert into public.memberships (organization_id, user_id, role, status) values (new_org_id, auth.uid(), 'owner', 'active');
  return new_org_id;
end;
$$;
revoke all on function public.create_organization(text) from public;
grant execute on function public.create_organization(text) to authenticated;
