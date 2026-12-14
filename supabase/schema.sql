create table if not exists public.athletes (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  avatar_url text
);

create table if not exists public.workouts (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.athletes (id) on delete cascade,
  date date not null,
  planned_miles numeric(7, 2) not null default 0 check (planned_miles >= 0),
  notes text not null default '',
  unique (athlete_id, date)
);

create index if not exists athletes_coach_id_idx on public.athletes (coach_id);
create index if not exists workouts_athlete_date_idx on public.workouts (athlete_id, date);

alter table public.athletes enable row level security;
alter table public.workouts enable row level security;

drop policy if exists "Coaches manage their athletes" on public.athletes;
create policy "Coaches manage their athletes"
  on public.athletes for all
  using (coach_id = (select auth.uid()))
  with check (coach_id = (select auth.uid()));

drop policy if exists "Coaches manage workouts for their athletes" on public.workouts;
create policy "Coaches manage workouts for their athletes"
  on public.workouts for all
  using (
    exists (
      select 1 from public.athletes
      where athletes.id = workouts.athlete_id
        and athletes.coach_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.athletes
      where athletes.id = workouts.athlete_id
        and athletes.coach_id = (select auth.uid())
    )
  );

grant select, insert, update, delete on public.athletes, public.workouts to authenticated;
