create extension if not exists pgcrypto with schema extensions;

create table if not exists public.athletes (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  avatar_url text,
  auth_user_id uuid unique references auth.users (id) on delete set null
);

alter table public.athletes
  add column if not exists auth_user_id uuid unique references auth.users (id) on delete set null;

create table if not exists public.workouts (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.athletes (id) on delete cascade,
  date date not null,
  activity_type text not null default 'run',
  planned_miles numeric(7, 2),
  notes text not null default '',
  actual_miles numeric(7, 2),
  completed_at timestamptz,
  unique (athlete_id, date)
);

alter table public.workouts
  add column if not exists activity_type text not null default 'run',
  add column if not exists actual_miles numeric(7, 2),
  add column if not exists completed_at timestamptz;

alter table public.workouts
  alter column planned_miles drop default,
  alter column planned_miles drop not null;

update public.workouts
set activity_type = 'rest',
    planned_miles = null
where activity_type = 'run'
  and planned_miles = 0;

alter table public.workouts
  drop constraint if exists workouts_activity_type_check,
  drop constraint if exists workouts_valid_plan_check,
  drop constraint if exists workouts_actual_miles_check,
  drop constraint if exists workouts_completion_check;

alter table public.workouts
  add constraint workouts_activity_type_check
    check (activity_type in ('run', 'rest', 'cross_training')),
  add constraint workouts_valid_plan_check
    check (
      (
        activity_type = 'run'
        and (
          (planned_miles is not null and planned_miles > 0)
          or (planned_miles is null and completed_at is not null)
        )
      )
      or (
        activity_type in ('rest', 'cross_training')
        and planned_miles is null
        and completed_at is null
      )
    ),
  add constraint workouts_actual_miles_check
    check (actual_miles is null or actual_miles >= 0),
  add constraint workouts_completion_check
    check (
      (completed_at is null or activity_type = 'run')
      and (actual_miles is null or completed_at is not null)
    );

create table if not exists public.athlete_invites (
  athlete_id uuid primary key references public.athletes (id) on delete cascade,
  code_hash bytea not null unique,
  expires_at timestamptz not null,
  redeemed_at timestamptz
);

create table if not exists public.user_roles (
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('coach', 'athlete')),
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);

insert into public.user_roles (user_id, role)
select coach_id, 'coach' from public.athletes
union
select auth_user_id, 'athlete' from public.athletes where auth_user_id is not null
on conflict (user_id, role) do nothing;

create index if not exists athletes_coach_id_idx on public.athletes (coach_id);
create index if not exists workouts_athlete_date_idx on public.workouts (athlete_id, date);

alter table public.athletes enable row level security;
alter table public.workouts enable row level security;
alter table public.athlete_invites enable row level security;
alter table public.user_roles enable row level security;

drop policy if exists "Users read their own roles" on public.user_roles;
create policy "Users read their own roles"
  on public.user_roles for select
  to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.user_roles from anon, authenticated;
grant select on public.user_roles to authenticated;

create or replace function public.ensure_coach_role()
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in before selecting the coach workspace.';
  end if;

  insert into public.user_roles (user_id, role)
  values (auth.uid(), 'coach')
  on conflict (user_id, role) do nothing;
end;
$$;

drop policy if exists "Coaches manage their athletes" on public.athletes;
drop policy if exists "Coaches and athletes read their profiles" on public.athletes;
drop policy if exists "Coaches add athletes" on public.athletes;
drop policy if exists "Athletes update their own avatar" on public.athletes;
drop policy if exists "Coaches delete their athletes" on public.athletes;

create policy "Coaches and athletes read their profiles"
  on public.athletes for select
  using (coach_id = (select auth.uid()) or auth_user_id = (select auth.uid()));

create policy "Coaches add athletes"
  on public.athletes for insert
  with check (coach_id = (select auth.uid()));

create policy "Athletes update their own avatar"
  on public.athletes for update
  using (auth_user_id = (select auth.uid()))
  with check (
    auth_user_id = (select auth.uid())
    and (
      avatar_url is null
      or (
        split_part(avatar_url, '/', 1) = coach_id::text
        and split_part(avatar_url, '/', 2) = id::text
        and array_length(string_to_array(avatar_url, '/'), 1) = 3
        and split_part(avatar_url, '/', 3) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$'
      )
    )
  );

create policy "Coaches delete their athletes"
  on public.athletes for delete
  using (coach_id = (select auth.uid()));

drop policy if exists "Coaches manage workouts for their athletes" on public.workouts;
drop policy if exists "Athletes read their workouts" on public.workouts;
drop policy if exists "Athletes update completion of their runs" on public.workouts;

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

create policy "Athletes read their workouts"
  on public.workouts for select
  using (
    exists (
      select 1 from public.athletes
      where athletes.id = workouts.athlete_id
        and athletes.auth_user_id = (select auth.uid())
    )
  );

create policy "Athletes update completion of their runs"
  on public.workouts for update
  using (
    activity_type = 'run'
    and exists (
      select 1 from public.athletes
      where athletes.id = workouts.athlete_id
        and athletes.auth_user_id = (select auth.uid())
    )
  )
  with check (
    activity_type = 'run'
    and exists (
      select 1 from public.athletes
      where athletes.id = workouts.athlete_id
        and athletes.auth_user_id = (select auth.uid())
    )
  );

create or replace function public.prevent_athlete_workout_plan_changes()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    return new;
  end if;

  if exists (
    select 1
    from public.athletes
    where id = old.athlete_id
      and coach_id = auth.uid()
  ) then
    return new;
  end if;

  if exists (
    select 1
    from public.athletes
    where id = old.athlete_id
      and auth_user_id = auth.uid()
  ) and (
    new.athlete_id is distinct from old.athlete_id
    or new.date is distinct from old.date
    or new.activity_type is distinct from old.activity_type
    or new.planned_miles is distinct from old.planned_miles
    or new.notes is distinct from old.notes
    or new.id is distinct from old.id
  ) then
    raise exception 'Athletes can only update run completion and actual mileage.';
  end if;

  return new;
end;
$$;

drop trigger if exists protect_athlete_workout_plans on public.workouts;
create trigger protect_athlete_workout_plans
  before update on public.workouts
  for each row execute function public.prevent_athlete_workout_plan_changes();

revoke all on public.athlete_invites from anon, authenticated;
-- Coaches may only set a name. Linking a login (auth_user_id) has to go through
-- redeem_athlete_invite, so nobody can attach an athlete to someone else's account.
revoke insert, update on public.athletes from anon, authenticated;
grant select, delete on public.athletes to authenticated;
grant insert (coach_id, name) on public.athletes to authenticated;
grant update (avatar_url) on public.athletes to authenticated;
grant select, insert, update, delete on public.workouts to authenticated;

create or replace function public.create_athlete_invite(p_athlete_id uuid)
returns text
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_code text := replace(gen_random_uuid()::text, '-', '');
begin
  if auth.uid() is null or not exists (
    select 1
    from public.athletes
    where id = p_athlete_id
      and coach_id = auth.uid()
      and auth_user_id is null
  ) then
    raise exception 'Athlete not found or already connected to an account.';
  end if;

  insert into public.athlete_invites (athlete_id, code_hash, expires_at, redeemed_at)
  values (
    p_athlete_id,
    extensions.digest(v_code, 'sha256'),
    now() + interval '7 days',
    null
  )
  on conflict (athlete_id) do update
  set code_hash = excluded.code_hash,
      expires_at = excluded.expires_at,
      redeemed_at = null;

  return v_code;
end;
$$;

create or replace function public.redeem_athlete_invite(p_code text)
returns uuid
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_athlete_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in before redeeming an athlete invite.';
  end if;

  if p_code is null or lower(trim(p_code)) !~ '^[0-9a-f]{32}$' then
    raise exception 'That invite code is invalid or expired.';
  end if;

  select athlete_id into v_athlete_id
  from public.athlete_invites
  where code_hash = extensions.digest(lower(trim(p_code)), 'sha256')
    and expires_at > now()
    and redeemed_at is null
  for update;

  if v_athlete_id is null then
    raise exception 'That invite code is invalid, expired, or already used.';
  end if;

  update public.athletes
  set auth_user_id = auth.uid()
  where id = v_athlete_id
    and auth_user_id is null;

  if not found then
    raise exception 'This athlete profile is already connected to an account.';
  end if;

  update public.athlete_invites
  set redeemed_at = now()
  where athlete_id = v_athlete_id;

  insert into public.user_roles (user_id, role)
  values (auth.uid(), 'athlete')
  on conflict (user_id, role) do nothing;

  return v_athlete_id;
end;
$$;

revoke all on function public.ensure_coach_role() from public, anon;
revoke all on function public.create_athlete_invite(uuid) from public, anon;
revoke all on function public.redeem_athlete_invite(text) from public, anon;
grant execute on function public.ensure_coach_role() to authenticated;
grant execute on function public.create_athlete_invite(uuid) to authenticated;
grant execute on function public.redeem_athlete_invite(text) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('athlete-avatars', 'athlete-avatars', false, 1048576, array['image/jpeg'])
on conflict (id) do update
set public = false,
    file_size_limit = 1048576,
    allowed_mime_types = array['image/jpeg'];

drop policy if exists "Athletes read their coach-scoped avatars" on storage.objects;
drop policy if exists "Athletes upload their own avatars" on storage.objects;
drop policy if exists "Athletes replace their own avatars" on storage.objects;
drop policy if exists "Athletes delete their own avatars" on storage.objects;

create policy "Athletes read their coach-scoped avatars"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'athlete-avatars'
    and array_length(storage.foldername(name), 1) = 2
    and split_part(name, '/', 3) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$'
    and exists (
      select 1
      from public.athletes
      where athletes.id::text = (storage.foldername(name))[2]
        and athletes.coach_id::text = (storage.foldername(name))[1]
        and (
          athletes.coach_id = (select auth.uid())
          or athletes.auth_user_id = (select auth.uid())
        )
    )
  );

create policy "Athletes upload their own avatars"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'athlete-avatars'
    and array_length(storage.foldername(name), 1) = 2
    and split_part(name, '/', 3) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$'
    and exists (
      select 1
      from public.athletes
      where athletes.id::text = (storage.foldername(name))[2]
        and athletes.coach_id::text = (storage.foldername(name))[1]
        and athletes.auth_user_id = (select auth.uid())
    )
  );

create policy "Athletes replace their own avatars"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'athlete-avatars'
    and array_length(storage.foldername(name), 1) = 2
    and split_part(name, '/', 3) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$'
    and exists (
      select 1
      from public.athletes
      where athletes.id::text = (storage.foldername(name))[2]
        and athletes.coach_id::text = (storage.foldername(name))[1]
        and athletes.auth_user_id = (select auth.uid())
    )
  )
  with check (
    bucket_id = 'athlete-avatars'
    and array_length(storage.foldername(name), 1) = 2
    and split_part(name, '/', 3) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$'
    and exists (
      select 1
      from public.athletes
      where athletes.id::text = (storage.foldername(name))[2]
        and athletes.coach_id::text = (storage.foldername(name))[1]
        and athletes.auth_user_id = (select auth.uid())
    )
  );

create policy "Athletes delete their own avatars"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'athlete-avatars'
    and array_length(storage.foldername(name), 1) = 2
    and split_part(name, '/', 3) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$'
    and exists (
      select 1
      from public.athletes
      where athletes.id::text = (storage.foldername(name))[2]
        and athletes.coach_id::text = (storage.foldername(name))[1]
        and athletes.auth_user_id = (select auth.uid())
    )
  );

-- Team announcements: written by a coach, read by the athletes linked to them.

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  category text not null check (category in ('practice', 'race', 'general')),
  title text not null check (length(trim(title)) between 1 and 120),
  body text not null default '' check (length(body) <= 2000),
  -- Local date and time at the event, so they read the same in every time zone.
  event_date date,
  event_time time,
  location text not null default '' check (length(location) <= 200),
  pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint announcements_time_needs_date check (event_time is null or event_date is not null)
);

create table if not exists public.announcement_receipts (
  announcement_id uuid not null references public.announcements (id) on delete cascade,
  athlete_id uuid not null references public.athletes (id) on delete cascade,
  confirmed_at timestamptz not null default now(),
  primary key (announcement_id, athlete_id)
);

create index if not exists announcements_coach_created_idx on public.announcements (coach_id, created_at desc);
create index if not exists announcement_receipts_athlete_idx on public.announcement_receipts (athlete_id);

alter table public.announcements enable row level security;
alter table public.announcement_receipts enable row level security;

drop policy if exists "Coaches manage their announcements" on public.announcements;
drop policy if exists "Athletes read their coach's announcements" on public.announcements;

create policy "Coaches manage their announcements"
  on public.announcements for all
  to authenticated
  using (coach_id = (select auth.uid()))
  with check (coach_id = (select auth.uid()));

create policy "Athletes read their coach's announcements"
  on public.announcements for select
  to authenticated
  using (
    exists (
      select 1 from public.athletes
      where athletes.coach_id = announcements.coach_id
        and athletes.auth_user_id = (select auth.uid())
    )
  );

drop policy if exists "Coaches and athletes read their receipts" on public.announcement_receipts;
drop policy if exists "Athletes confirm their coach's announcements" on public.announcement_receipts;

create policy "Coaches and athletes read their receipts"
  on public.announcement_receipts for select
  to authenticated
  using (
    exists (
      select 1 from public.announcements
      where announcements.id = announcement_receipts.announcement_id
        and announcements.coach_id = (select auth.uid())
    )
    or exists (
      select 1 from public.athletes
      where athletes.id = announcement_receipts.athlete_id
        and athletes.auth_user_id = (select auth.uid())
    )
  );

create policy "Athletes confirm their coach's announcements"
  on public.announcement_receipts for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.athletes
      join public.announcements on announcements.coach_id = athletes.coach_id
      where athletes.id = announcement_receipts.athlete_id
        and athletes.auth_user_id = (select auth.uid())
        and announcements.id = announcement_receipts.announcement_id
    )
  );

revoke all on public.announcements from anon, authenticated;
revoke all on public.announcement_receipts from anon, authenticated;
grant select, delete on public.announcements to authenticated;
grant insert (category, title, body, event_date, event_time, location, pinned) on public.announcements to authenticated;
grant update (category, title, body, event_date, event_time, location, pinned) on public.announcements to authenticated;
grant select on public.announcement_receipts to authenticated;
grant insert (announcement_id, athlete_id) on public.announcement_receipts to authenticated;

-- A changed time or place must be confirmed again. Pinning alone doesn't count.
create or replace function public.reset_announcement_receipts()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if (new.category, new.title, new.body, new.event_date, new.event_time, new.location)
    is distinct from (old.category, old.title, old.body, old.event_date, old.event_time, old.location) then
    new.updated_at := now();
    delete from public.announcement_receipts where announcement_id = old.id;
  end if;
  return new;
end;
$$;

revoke all on function public.reset_announcement_receipts() from public, anon, authenticated;

drop trigger if exists announcement_changes_need_confirmation on public.announcements;
create trigger announcement_changes_need_confirmation
  before update on public.announcements
  for each row execute function public.reset_announcement_receipts();
