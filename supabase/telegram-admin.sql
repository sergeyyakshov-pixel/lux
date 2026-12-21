create table if not exists public.lux_telegram_admin_state (
chat_id text primary key,
state jsonb not null default '{}'::jsonb,
updated_at timestamptz not null default now()
);
alter table public.lux_telegram_admin_state enable row level security;
revoke all on public.lux_telegram_admin_state from public,anon,authenticated;
grant all on public.lux_telegram_admin_state to service_role;
create or replace function public.lux_telegram_update(p_entity text,p_id text,p_original jsonb,p_patch jsonb,p_delete boolean default false)
returns jsonb language plpgsql security invoker set search_path=''
as $$
declare target text; allowed text[]; columns_sql text; result jsonb;
begin
case p_entity
when 'a' then target:='lux_applications';allowed:=array['status','reviewed_by','reviewed_at','admin_comment','archived_at'];
when 'r' then target:='lux_residents';allowed:=array['nickname','role','description','avatar_url','telegram','discord','vk','is_active'];
when 'n' then target:='lux_news';allowed:=array['title','content','category','image_url','published','is_archived','archived_at'];
when 's' then target:='lux_social_links';allowed:=array['name','url','icon','description','is_active','sort_order'];
else raise exception 'Unknown entity';
end case;
if p_delete then
execute format('delete from public.%I t where id::text=$1 and to_jsonb(t)=$2 returning to_jsonb(t)',target)
into result using p_id,p_original;
else
if p_patch is null or jsonb_typeof(p_patch)<>'object' or p_patch='{}'::jsonb then raise exception 'Empty patch';end if;
if exists(select 1 from jsonb_object_keys(p_patch) k where not(k=any(allowed))) then raise exception 'Invalid field';end if;
select string_agg(format('%I',k),',') into columns_sql from jsonb_object_keys(p_patch) k;
execute format('update public.%I t set (%s)=(select %s from jsonb_populate_record(null::public.%I,$1)) where id::text=$2 and to_jsonb(t)=$3 returning to_jsonb(t)',target,columns_sql,columns_sql,target)
into result using p_patch,p_id,p_original;
end if;
return result;
end;
$$;
revoke all on function public.lux_telegram_update(text,text,jsonb,jsonb,boolean) from public,anon,authenticated;
grant execute on function public.lux_telegram_update(text,text,jsonb,jsonb,boolean) to service_role;
create or replace function lux_notifications.send_application() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare webhook_secret text;
begin
  select decrypted_secret into webhook_secret from vault.decrypted_secrets
  where name = 'lux_application_webhook' limit 1;
  if webhook_secret is null then
    raise warning 'LUX notification secret missing';
    return new;
  end if;
  perform net.http_post(
    url := 'https://hxdlrvrymoffsjebereh.supabase.co/functions/v1/lux-application-notify',
    headers := jsonb_build_object('Content-Type','application/json','x-lux-secret',webhook_secret),
    body := jsonb_build_object('type','INSERT','schema',TG_TABLE_SCHEMA,'table',TG_TABLE_NAME,
      'record',jsonb_build_object('id',NEW.id,'application_type',NEW.application_type,
        'minecraft_nickname',NEW.minecraft_nickname,'position',NEW.position)),
    timeout_milliseconds := 10000
  );
  return new;
exception when others then
  raise warning 'LUX notification could not be queued';
  return new;
end;
$$;
revoke all on function lux_notifications.send_application() from public, anon, authenticated;