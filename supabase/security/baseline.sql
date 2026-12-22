begin;
-- Legacy signup RPCs bypassed moderation. The current winter client inserts
-- into lux_applications directly and does not call these RPCs.
revoke execute on function public.lux_join_city(text,text,text) from public,anon,authenticated;
revoke execute on function public.lux_submit_application(text,text,text,text,text) from public,anon,authenticated;
-- TRUNCATE is not governed by row level security.
revoke truncate,references,trigger on all tables in schema public from public,anon,authenticated;
-- Retired tables have no current client writers. Preserve SELECT + RLS only.
revoke insert,update,delete on public.residents,public.lux_vacancy_applications from public,anon,authenticated;
-- Public submissions must never set an approval or moderation metadata.
alter policy public_submit_lux_applications on public.lux_applications
with check (
 application_type in ('join','vacancy')
 and status='pending' and reviewed_by is null and reviewed_at is null
 and admin_comment is null and archived_at is null
 and char_length(trim(minecraft_nickname)) between 1 and 32
 and (telegram is null or char_length(telegram)<=100)
 and (message is null or char_length(message)<=2000)
 and (position is null or char_length(position)<=100)
 and (application_type<>'vacancy' or char_length(trim(position)) between 1 and 100)
);
revoke insert on public.lux_applications from public,anon,authenticated;
grant insert(id,minecraft_nickname,telegram,message,application_type,position,status)
 on public.lux_applications to anon,authenticated;
commit;
