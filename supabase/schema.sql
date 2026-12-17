-- Free Time: Weekly Friend Hangout Scheduler
-- Run this SQL in your Supabase project's SQL Editor.

create table if not exists public.participants (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 40),
  name_lower text generated always as (lower(trim(name))) stored unique,
  created_at timestamptz not null default now()
);

create table if not exists public.availabilities (
  id uuid primary key default gen_random_uuid(),
  participant_id uuid not null references public.participants(id) on delete cascade,
  day_date date not null,
  hour smallint not null check (hour >= 8 and hour <= 23),
  created_at timestamptz not null default now(),
  unique (participant_id, day_date, hour)
);

create index if not exists idx_availabilities_day_date
  on public.availabilities (day_date);

create index if not exists idx_availabilities_participant_date
  on public.availabilities (participant_id, day_date);

-- Open RLS policies for a trusted no-login friend group board.
alter table public.participants enable row level security;
alter table public.availabilities enable row level security;

drop policy if exists "Allow public read participants" on public.participants;
create policy "Allow public read participants"
  on public.participants for select
  to anon, authenticated
  using (true);

drop policy if exists "Allow public insert participants" on public.participants;
create policy "Allow public insert participants"
  on public.participants for insert
  to anon, authenticated
  with check (true);

drop policy if exists "Allow public read availabilities" on public.availabilities;
create policy "Allow public read availabilities"
  on public.availabilities for select
  to anon, authenticated
  using (true);

drop policy if exists "Allow public insert availabilities" on public.availabilities;
create policy "Allow public insert availabilities"
  on public.availabilities for insert
  to anon, authenticated
  with check (true);

drop policy if exists "Allow public delete availabilities" on public.availabilities;
create policy "Allow public delete availabilities"
  on public.availabilities for delete
  to anon, authenticated
  using (true);

-- Enable live sync across friends' devices.
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'participants'
  ) then
    alter publication supabase_realtime add table public.participants;
  end if;

  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'availabilities'
  ) then
    alter publication supabase_realtime add table public.availabilities;
  end if;
end $$;
