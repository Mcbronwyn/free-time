-- Free Time: Weekly Friend Hangout Scheduler
-- Run this SQL in your Supabase project's SQL Editor.

create table if not exists public.participants (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 40),
  name_lower text generated always as (lower(trim(name))) stored unique,
  created_at timestamptz not null default now()
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 1 and 60),
  created_by_participant_id uuid references public.participants(id) on delete set null,
  created_by_name text,
  created_at timestamptz not null default now()
);

create table if not exists public.event_availabilities (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  participant_id uuid not null references public.participants(id) on delete cascade,
  day_date date not null,
  hour smallint not null check (hour >= 8 and hour <= 23),
  created_at timestamptz not null default now(),
  unique (event_id, participant_id, day_date, hour)
);

create index if not exists idx_event_availabilities_event_date
  on public.event_availabilities (event_id, day_date);

create index if not exists idx_event_availabilities_participant
  on public.event_availabilities (event_id, participant_id, day_date);

-- Seed a starter event if empty.
insert into public.events (title)
select 'Weekend Hangout'
where not exists (select 1 from public.events);

-- Open RLS policies for a trusted no-login friend group board.
alter table public.participants enable row level security;
alter table public.events enable row level security;
alter table public.event_availabilities enable row level security;

create policy "Allow public read participants"
  on public.participants for select
  to anon, authenticated
  using (true);

create policy "Allow public insert participants"
  on public.participants for insert
  to anon, authenticated
  with check (true);

create policy "Allow public read events"
  on public.events for select
  to anon, authenticated
  using (true);

create policy "Allow public insert events"
  on public.events for insert
  to anon, authenticated
  with check (true);

create policy "Allow public update events"
  on public.events for update
  to anon, authenticated
  using (true)
  with check (true);

create policy "Allow public delete events"
  on public.events for delete
  to anon, authenticated
  using (true);

create policy "Allow public read event_availabilities"
  on public.event_availabilities for select
  to anon, authenticated
  using (true);

create policy "Allow public insert event_availabilities"
  on public.event_availabilities for insert
  to anon, authenticated
  with check (true);

create policy "Allow public delete event_availabilities"
  on public.event_availabilities for delete
  to anon, authenticated
  using (true);

-- Enable live sync across friends' devices.
alter publication supabase_realtime add table public.participants;
alter publication supabase_realtime add table public.events;
alter publication supabase_realtime add table public.event_availabilities;
