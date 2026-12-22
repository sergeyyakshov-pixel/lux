begin;
create table private.lux_security_limits(
 scope text not null, subject text not null, bucket bigint not null,
 hits integer not null, expires_at timestamptz not null,
 primary key(scope,subject,bucket)
);
create index lux_security_limits_expiry on private.lux_security_limits(expires_at);
alter table private.lux_security_limits enable row level security;
revoke all on private.lux_security_limits from public,anon,authenticated;
create function private.lux_take_limit(p_scope text,p_subject text,p_limit integer,p_window integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare b bigint:=floor(extract(epoch from clock_timestamp())/p_window)::bigint; n integer;
begin
 if p_limit<1 or p_window<1 or p_window>86400 or length(p_subject)>128 then raise exception 'Invalid limit';end if;
 insert into private.lux_security_limits(scope,subject,bucket,hits,expires_at)
 values(p_scope,p_subject,b,1,to_timestamp((b+1)*p_window)+interval '1 hour')
 on conflict(scope,subject,bucket) do update set hits=private.lux_security_limits.hits+1
 where private.lux_security_limits.hits<p_limit returning hits into n;
 return jsonb_build_object('allowed',n is not null,'retry_after',greatest(1,ceil((b+1)*p_window-extract(epoch from clock_timestamp()))::integer));
end;$$;
revoke all on function private.lux_take_limit(text,text,integer,integer) from public,anon,authenticated;
grant usage on schema private to service_role;
grant execute on function private.lux_take_limit(text,text,integer,integer) to service_role;
create function public.lux_security_gate(p_scope text,p_subject text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare short_limit integer;short_window integer;hour_limit integer;r jsonb;
begin
 if p_subject!~'^[a-f0-9]{64}$' then raise exception 'Invalid subject';end if;
 case p_scope
 when 'admin_login' then short_limit:=5;short_window:=60;hour_limit:=30;
 when 'spring_submit' then short_limit:=10;short_window:=600;hour_limit:=30;
 when 'spring_idea' then short_limit:=5;short_window:=600;hour_limit:=15;
 when 'spring_status' then short_limit:=30;short_window:=60;hour_limit:=300;
 else raise exception 'Invalid scope';end case;
 r:=private.lux_take_limit(p_scope||'_burst',p_subject,short_limit,short_window);
 if not (r->>'allowed')::boolean then return r;end if;
 return private.lux_take_limit(p_scope||'_hour',p_subject,hour_limit,3600);
end;$$;
revoke all on function public.lux_security_gate(text,text) from public,anon,authenticated;
grant execute on function public.lux_security_gate(text,text) to service_role;
create function private.lux_limit_public_application()
returns trigger language plpgsql security definer set search_path='' as $$
declare caller text;h jsonb;ip text;subject text;r jsonb;
begin
 caller:=coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'role',current_setting('role',true));
 if caller not in ('anon','authenticated') then return new;end if;
 if caller='authenticated' and private.is_lux_admin() then return new;end if;
 h:=coalesce(nullif(current_setting('request.headers',true),'')::jsonb,'{}'::jsonb);
 ip:=trim(split_part(coalesce(h->>'x-forwarded-for','unknown'),',',1));
 if length(ip)>128 then ip:='unknown';end if;
 subject:=encode(extensions.digest(ip,'sha256'),'hex');
 r:=private.lux_take_limit('public_application_ip',subject,10,600);
 if (r->>'allowed')::boolean then
  subject:=encode(extensions.digest(lower(trim(new.minecraft_nickname)),'sha256'),'hex');
  r:=private.lux_take_limit('public_application_nickname',subject,3,3600);
 end if;
 if not (r->>'allowed')::boolean then
  raise sqlstate 'PT429' using message='Слишком много заявок. Попробуй позже.';
 end if;
 return new;
end;$$;
revoke all on function private.lux_limit_public_application() from public,anon,authenticated;
create trigger lux_application_rate_limit before insert on public.lux_applications
for each row execute function private.lux_limit_public_application();
select cron.schedule('lux_security_limit_cleanup','17 * * * *',$job$delete from private.lux_security_limits where expires_at<now()$job$);
commit;
