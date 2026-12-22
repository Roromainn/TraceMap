-- Aperçu simplifié de la trace (carte globale) et droit de modifier ses activités.
-- Réexécutable : ne supprime aucune donnée.

alter table public.activities add column if not exists preview jsonb;

-- Reprise des activités déjà enregistrées : environ 200 points [lng, lat] par trace.
update public.activities a set preview = (
  select jsonb_agg(jsonb_build_array(p.lng, p.lat) order by p.seq)
  from (
    select seq, lng, lat,
           row_number() over (order by seq) - 1 as i,
           count(*) over () as n
    from public.activity_points where activity_id = a.id
  ) p
  where p.i % greatest(ceil(p.n / 200.0)::int, 1) = 0 or p.i = p.n - 1
)
where a.preview is null;

drop policy if exists "Users can update own activities" on public.activities;
create policy "Users can update own activities" on public.activities
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
