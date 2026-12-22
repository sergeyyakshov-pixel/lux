begin;
create or replace function public.set_lux_application_status() returns trigger language plpgsql set search_path='' as $$
begin
 if new.application_type not in ('join','vacancy') or new.application_type is null then raise exception 'Неизвестный тип заявки';end if;
 new.status:='pending';new.reviewed_at:=null;new.reviewed_by:=null;new.admin_comment:=null;new.archived_at:=null;return new;
end;$$;
revoke execute on function public.set_lux_application_status() from public,anon,authenticated;
commit;
