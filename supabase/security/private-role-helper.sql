begin;
create function private.lux_has_role(allowed_roles text[]) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.lux_admins where user_id=(select auth.uid()) and role=any(allowed_roles));
$$;
revoke all on function private.lux_has_role(text[]) from public;
grant usage on schema private to anon,authenticated;
grant execute on function private.lux_has_role(text[]) to anon,authenticated;
do $$declare p record;q text;w text;begin
 for p in select * from pg_policies where schemaname='public' and (qual like '%lux_has_role(%' or with_check like '%lux_has_role(%')loop
  q:=replace(replace(p.qual,'public.lux_has_role(','lux_has_role('),'lux_has_role(','private.lux_has_role(');
  w:=replace(replace(p.with_check,'public.lux_has_role(','lux_has_role('),'lux_has_role(','private.lux_has_role(');
  execute format('alter policy %I on %I.%I%s%s',p.policyname,p.schemaname,p.tablename,
   case when q is not null then ' using ('||q||')'else ''end,
   case when w is not null then ' with check ('||w||')'else ''end);
 end loop;
end$$;
revoke all on function public.lux_has_role(text[]) from public,anon,authenticated;
commit;
