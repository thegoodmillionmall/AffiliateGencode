create table if not exists public.tgm_records (
  id text primary key,
  type text not null check (type in ('gen-code', 'support')),
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tgm_admin_users (
  id text primary key,
  username text not null unique,
  password text not null,
  role text not null check (role in ('admin', 'approver', 'viewer')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tgm_settings (
  key text primary key,
  value jsonb not null default 'null'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.tgm_set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists tgm_records_updated_at on public.tgm_records;
create trigger tgm_records_updated_at
before update on public.tgm_records
for each row execute function public.tgm_set_updated_at();

drop trigger if exists tgm_admin_users_updated_at on public.tgm_admin_users;
create trigger tgm_admin_users_updated_at
before update on public.tgm_admin_users
for each row execute function public.tgm_set_updated_at();

drop trigger if exists tgm_settings_updated_at on public.tgm_settings;
create trigger tgm_settings_updated_at
before update on public.tgm_settings
for each row execute function public.tgm_set_updated_at();

alter table public.tgm_records enable row level security;
alter table public.tgm_admin_users enable row level security;
alter table public.tgm_settings enable row level security;

drop policy if exists "Allow public app access to records" on public.tgm_records;
create policy "Allow public app access to records"
on public.tgm_records
for all
using (true)
with check (true);

drop policy if exists "Allow public app access to admin users" on public.tgm_admin_users;
create policy "Allow public app access to admin users"
on public.tgm_admin_users
for all
using (true)
with check (true);

drop policy if exists "Allow public app access to settings" on public.tgm_settings;
create policy "Allow public app access to settings"
on public.tgm_settings
for all
using (true)
with check (true);

insert into public.tgm_admin_users (id, username, password, role)
values ('user-admin-default', 'admin', 'admin123', 'admin')
on conflict (username) do nothing;
