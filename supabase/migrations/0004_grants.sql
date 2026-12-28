grant select, insert, update, delete on public.organizations to authenticated;
grant select, insert, update, delete on public.memberships to authenticated;
grant execute on function public.current_org_ids() to authenticated;
grant execute on function public.is_org_admin(uuid) to authenticated;
grant execute on function public.org_has_members(uuid) to authenticated;
grant execute on function public.create_organization(text) to authenticated;
