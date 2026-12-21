begin;

-- This migration uses the existing administrator table and role names.
-- RLS must already be enabled before granting DELETE.
do $$
begin
  if not exists (
    select 1
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = 'lux_applications'
      and c.relrowsecurity
  ) then
    raise exception 'RLS is not enabled on public.lux_applications. Review existing policies before applying DELETE permissions.';
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'lux_applications'
      and policyname = 'lux_applications_admin_delete_v2'
  ) then
    create policy lux_applications_admin_delete_v2
      on public.lux_applications
      for delete
      to authenticated
      using (
        exists (
          select 1
          from public.lux_admins administrator
          where administrator.user_id = (select auth.uid())
            and administrator.role in ('owner', 'editor')
        )
      );
  end if;
end;
$$;

grant delete on table public.lux_applications to authenticated;

commit;
