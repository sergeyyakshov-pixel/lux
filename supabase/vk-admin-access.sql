create table public.lux_vk_admins (
  user_id text primary key check (user_id ~ '^[1-9][0-9]{0,15}$'),
  display_name text not null default '',
  actor_id uuid not null unique default gen_random_uuid(),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.lux_vk_admins enable row level security;
revoke all on table public.lux_vk_admins from public,anon,authenticated;
grant all on table public.lux_vk_admins to service_role;