-- TraceMap : schéma et sécurité (RLS).
-- À exécuter dans Supabase > SQL Editor. Réexécutable : ne supprime aucune donnée.

create table if not exists public.activities (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users,
  title         text,
  type          text check (type in ('run', 'ride', 'hike', 'other')),
  started_at    timestamptz not null,
  duration_s    integer not null,
  distance_m    float not null,
  elevation_m   float,
  avg_speed_ms  float,
  avg_hr        integer,
  raw_file_path text,
  source        text,
  created_at    timestamptz default now()
);

create table if not exists public.activity_points (
  id          bigserial primary key,
  activity_id uuid references public.activities on delete cascade,
  seq         integer not null,
  lat         float not null,
  lng         float not null,
  altitude_m  float,
  speed_ms    float,
  heart_rate  integer,
  "timestamp" timestamptz not null
);

alter table public.activities add column if not exists raw_file_path text;

-- L'application enregistre aussi des activités GPS ('recording').
alter table public.activities drop constraint if exists activities_source_check;
alter table public.activities add constraint activities_source_check
  check (source in ('garmin', 'gpx_import', 'recording'));

create index if not exists activities_user_idx on public.activities (user_id);
create index if not exists activities_started_at_idx on public.activities (started_at);
create index if not exists activity_points_activity_idx on public.activity_points (activity_id, seq);

alter table public.activities enable row level security;
alter table public.activity_points enable row level security;

drop policy if exists "Users can view own activities" on public.activities;
create policy "Users can view own activities" on public.activities
  for select using (auth.uid() = user_id);

drop policy if exists "Users can insert own activities" on public.activities;
create policy "Users can insert own activities" on public.activities
  for insert with check (auth.uid() = user_id);

drop policy if exists "Users can delete own activities" on public.activities;
create policy "Users can delete own activities" on public.activities
  for delete using (auth.uid() = user_id);

drop policy if exists "Users can view own activity points" on public.activity_points;
create policy "Users can view own activity points" on public.activity_points
  for select using (exists (
    select 1 from public.activities a
    where a.id = activity_points.activity_id and a.user_id = auth.uid()));

drop policy if exists "Users can insert own activity points" on public.activity_points;
create policy "Users can insert own activity points" on public.activity_points
  for insert with check (exists (
    select 1 from public.activities a
    where a.id = activity_points.activity_id and a.user_id = auth.uid()));

drop policy if exists "Users can delete own activity points" on public.activity_points;
create policy "Users can delete own activity points" on public.activity_points
  for delete using (exists (
    select 1 from public.activities a
    where a.id = activity_points.activity_id and a.user_id = auth.uid()));

-- Contrôle : rowsecurity doit valoir true, et aucune autre règle que les six
-- ci-dessus ne doit apparaître (une règle "using (true)" ouvrirait tout).
select tablename, rowsecurity from pg_tables where schemaname = 'public';
select tablename, policyname, cmd, qual, with_check from pg_policies where schemaname = 'public';
