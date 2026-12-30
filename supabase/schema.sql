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

-- "Athletes read their workouts" is created further down, because it depends on plan release.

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
    if new.coach_reply is distinct from old.coach_reply then
      new.coach_replied_at := case when new.coach_reply = '' then null else now() end;
    end if;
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
    or new.release_mode is distinct from old.release_mode
    or new.release_time is distinct from old.release_time
    or new.run_type is distinct from old.run_type
    or new.coach_reply is distinct from old.coach_reply
    or new.coach_replied_at is distinct from old.coach_replied_at
  ) then
    raise exception 'Athletes can only update their own run log and feedback.';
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
  category text not null check (category in ('practice', 'race', 'meeting', 'meetup', 'general')),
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

-- Added with events: more kinds, and whether each athlete is going. Null means they only confirmed.
alter table public.announcements drop constraint if exists announcements_category_check;
alter table public.announcements add constraint announcements_category_check
  check (category in ('practice', 'race', 'meeting', 'meetup', 'general'));
alter table public.announcement_receipts add column if not exists going boolean;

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
drop policy if exists "Athletes change their own answers" on public.announcement_receipts;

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

create policy "Athletes change their own answers"
  on public.announcement_receipts for update
  to authenticated
  using (
    exists (
      select 1 from public.athletes
      where athletes.id = announcement_receipts.athlete_id
        and athletes.auth_user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.athletes
      where athletes.id = announcement_receipts.athlete_id
        and athletes.auth_user_id = (select auth.uid())
    )
  );

revoke all on public.announcements from anon, authenticated;
revoke all on public.announcement_receipts from anon, authenticated;
grant select, delete on public.announcements to authenticated;
grant insert (category, title, body, event_date, event_time, location, pinned) on public.announcements to authenticated;
grant update (category, title, body, event_date, event_time, location, pinned) on public.announcements to authenticated;
grant select on public.announcement_receipts to authenticated;
grant insert (announcement_id, athlete_id, going) on public.announcement_receipts to authenticated;
grant update (going) on public.announcement_receipts to authenticated;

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

-- Coach settings, plan release, run feedback, health reports and reminders.

create table if not exists public.coach_settings (
  coach_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  time_zone text not null default 'UTC',
  -- When athletes can see their plan. "weekly" opens a whole week on release_weekday of the week before.
  release_mode text not null default 'immediate'
    check (release_mode in ('immediate', 'weekly', 'night_before', 'day_of', 'manual')),
  release_weekday smallint not null default 6 check (release_weekday between 0 and 6), -- 0 is Monday
  release_time time not null default '18:00',
  -- What athletes see before a workout opens.
  release_preview text not null default 'type' check (release_preview in ('type', 'exists', 'nothing')),
  planning_rhythm text not null default 'weekly' check (planning_rhythm in ('weekly', 'monthly')),
  summary_enabled boolean not null default true,
  summary_time time not null default '08:00'
);

alter table public.coach_settings
  -- The coach's own wording for swipe replies. Null uses the standard ones.
  add column if not exists quick_replies jsonb;
alter table public.coach_settings drop constraint if exists coach_settings_replies_check;
alter table public.coach_settings add constraint coach_settings_replies_check
  check (quick_replies is null or length(quick_replies::text) <= 3000);

create or replace function public.check_coach_time_zone()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.time_zone) then
    raise exception 'That time zone isn''t supported.';
  end if;
  return new;
end;
$$;

drop trigger if exists coach_time_zone_is_valid on public.coach_settings;
create trigger coach_time_zone_is_valid
  before insert or update of time_zone on public.coach_settings
  for each row execute function public.check_coach_time_zone();

alter table public.workouts
  -- Null follows the coach's setting.
  add column if not exists release_mode text,
  add column if not exists release_time time,
  -- Null when the notes already say what kind of run it is.
  add column if not exists run_type text,
  add column if not exists effort smallint,
  -- What the athlete knows about the run, typed in by hand.
  add column if not exists duration_seconds integer,
  add column if not exists heart_rate smallint,
  add column if not exists place text,
  add column if not exists athlete_note text not null default '',
  add column if not exists coach_reply text not null default '',
  add column if not exists coach_replied_at timestamptz;

alter table public.workouts
  drop constraint if exists workouts_release_check,
  drop constraint if exists workouts_run_type_check,
  drop constraint if exists workouts_details_check,
  drop constraint if exists workouts_feedback_check;

alter table public.workouts
  add constraint workouts_release_check
    check (
      release_mode is null
      or release_mode in ('immediate', 'manual')
      or (release_mode in ('night_before', 'day_of') and release_time is not null)
    ),
  add constraint workouts_details_check
    check (
      (duration_seconds is null or duration_seconds between 1 and 172800)
      and (heart_rate is null or heart_rate between 30 and 250)
      and (place is null or place in ('outside', 'treadmill', 'track'))
      and (completed_at is not null or (duration_seconds is null and heart_rate is null and place is null))
    ),
  add constraint workouts_run_type_check
    check (run_type is null or (activity_type = 'run' and run_type in ('easy', 'workout', 'long'))),
  add constraint workouts_feedback_check
    check (
      (effort is null or (effort between 1 and 5 and completed_at is not null))
      and length(athlete_note) <= 1000
      and length(coach_reply) <= 1000
    );

/* The moment a workout opens. -infinity means right away; infinity means the coach has to release it. */
create or replace function public.get_release_moment(p_date date, p_mode text, p_weekday smallint, p_time time, p_time_zone text)
returns timestamptz
language sql
stable
set search_path = public, pg_temp
as $$
  select case p_mode
    when 'manual' then 'infinity'::timestamptz
    when 'weekly' then ((date_trunc('week', p_date::timestamp)::date - 7 + p_weekday) + p_time) at time zone p_time_zone
    when 'night_before' then ((p_date - 1) + p_time) at time zone p_time_zone
    when 'day_of' then (p_date + p_time) at time zone p_time_zone
    else '-infinity'::timestamptz
  end;
$$;

/*
 * Whether the athlete may see a workout. Rest days, logged runs and past days are always visible.
 * Security definer because athletes can't read their coach's settings.
 */
create or replace function public.is_workout_released(p_workout public.workouts)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select p_workout.activity_type = 'rest'
    or p_workout.completed_at is not null
    or coalesce((
      select p_workout.date < (now() at time zone settings.time_zone)::date
        or now() >= public.get_release_moment(
          p_workout.date,
          coalesce(p_workout.release_mode, settings.release_mode),
          settings.release_weekday,
          case when p_workout.release_mode is null then settings.release_time else p_workout.release_time end,
          settings.time_zone
        )
      from public.athletes
      join public.coach_settings settings on settings.coach_id = athletes.coach_id
      where athletes.id = p_workout.athlete_id
    ), coalesce(p_workout.release_mode, 'immediate') = 'immediate');
$$;

create policy "Athletes read their workouts"
  on public.workouts for select
  using (
    exists (
      select 1 from public.athletes
      where athletes.id = workouts.athlete_id
        and athletes.auth_user_id = (select auth.uid())
    )
    and public.is_workout_released(workouts)
  );

/* What the signed-in athlete may know about workouts that haven't opened. Never miles or notes. */
create or replace function public.get_locked_workouts()
returns table (date date, activity_type text, releases_at timestamptz)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    workouts.date,
    case when settings.release_preview = 'type' then workouts.activity_type end,
    nullif(public.get_release_moment(
      workouts.date,
      coalesce(workouts.release_mode, settings.release_mode),
      settings.release_weekday,
      case when workouts.release_mode is null then settings.release_time else workouts.release_time end,
      settings.time_zone
    ), 'infinity')
  from public.workouts
  join public.athletes on athletes.id = workouts.athlete_id
  join public.coach_settings settings on settings.coach_id = athletes.coach_id
  where athletes.auth_user_id = auth.uid()
    and settings.release_preview <> 'nothing'
    and not public.is_workout_released(workouts)
  order by workouts.date;
$$;

-- An athlete telling their coach they're hurt, sick or away.
create table if not exists public.athlete_reports (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.athletes (id) on delete cascade,
  kind text not null check (kind in ('injury', 'illness', 'away')),
  note text not null default '' check (length(note) <= 1000),
  created_at timestamptz not null default now(),
  acknowledged_at timestamptz,
  resolved_at timestamptz,
  pushed_at timestamptz
);

alter table public.athlete_reports
  add column if not exists coach_reply text not null default '';
alter table public.athlete_reports drop constraint if exists athlete_reports_reply_check;
alter table public.athlete_reports add constraint athlete_reports_reply_check check (length(coach_reply) <= 1000);

/* Both sides may update a report, but only the coach can speak for the coach. */
create or replace function public.protect_report_reply()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.coach_reply is distinct from old.coach_reply and auth.uid() is not null and not exists (
    select 1 from public.athletes where id = old.athlete_id and coach_id = auth.uid()
  ) then
    raise exception 'Only the coach can reply to a report.';
  end if;
  return new;
end;
$$;

drop trigger if exists protect_report_reply on public.athlete_reports;
create trigger protect_report_reply
  before update on public.athlete_reports
  for each row execute function public.protect_report_reply();

create unique index if not exists athlete_reports_one_open_idx on public.athlete_reports (athlete_id) where resolved_at is null;

-- A week that doesn't count against an athlete's weeks on plan.
create table if not exists public.week_passes (
  athlete_id uuid not null references public.athletes (id) on delete cascade,
  week_start date not null check (extract(isodow from week_start) = 1),
  primary key (athlete_id, week_start)
);

create table if not exists public.goal_races (
  athlete_id uuid primary key references public.athletes (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 80),
  race_date date not null
);

create table if not exists public.push_tokens (
  token text primary key,
  user_id uuid not null references auth.users (id) on delete cascade
);

create index if not exists push_tokens_user_idx on public.push_tokens (user_id);

create table if not exists public.notification_log (
  coach_id uuid not null references auth.users (id) on delete cascade,
  key text not null,
  kind text not null check (kind in ('summary', 'planning')),
  body text not null default '',
  local_date date not null,
  primary key (coach_id, key)
);

alter table public.coach_settings enable row level security;
alter table public.athlete_reports enable row level security;
alter table public.week_passes enable row level security;
alter table public.goal_races enable row level security;
alter table public.push_tokens enable row level security;
alter table public.notification_log enable row level security;

/* Security definer keeps the policies below short. Each only answers about the caller. */
create or replace function public.is_coach_of(p_athlete_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (select 1 from public.athletes where id = p_athlete_id and coach_id = auth.uid());
$$;

create or replace function public.is_own_athlete(p_athlete_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (select 1 from public.athletes where id = p_athlete_id and auth_user_id = auth.uid());
$$;

drop policy if exists "Coaches manage their settings" on public.coach_settings;
create policy "Coaches manage their settings"
  on public.coach_settings for all
  to authenticated
  using (coach_id = (select auth.uid()))
  with check (coach_id = (select auth.uid()));

drop policy if exists "Coaches and athletes read reports" on public.athlete_reports;
drop policy if exists "Athletes send reports" on public.athlete_reports;
drop policy if exists "Coaches and athletes close reports" on public.athlete_reports;
create policy "Coaches and athletes read reports"
  on public.athlete_reports for select
  to authenticated
  using (public.is_coach_of(athlete_id) or public.is_own_athlete(athlete_id));
create policy "Athletes send reports"
  on public.athlete_reports for insert
  to authenticated
  with check (public.is_own_athlete(athlete_id));
create policy "Coaches and athletes close reports"
  on public.athlete_reports for update
  to authenticated
  using (public.is_coach_of(athlete_id) or public.is_own_athlete(athlete_id))
  with check (public.is_coach_of(athlete_id) or public.is_own_athlete(athlete_id));

drop policy if exists "Coaches manage passes" on public.week_passes;
drop policy if exists "Athletes read their passes" on public.week_passes;
create policy "Coaches manage passes"
  on public.week_passes for all
  to authenticated
  using (public.is_coach_of(athlete_id))
  with check (public.is_coach_of(athlete_id));
create policy "Athletes read their passes"
  on public.week_passes for select
  to authenticated
  using (public.is_own_athlete(athlete_id));

drop policy if exists "Coaches and athletes manage goal races" on public.goal_races;
create policy "Coaches and athletes manage goal races"
  on public.goal_races for all
  to authenticated
  using (public.is_coach_of(athlete_id) or public.is_own_athlete(athlete_id))
  with check (public.is_coach_of(athlete_id) or public.is_own_athlete(athlete_id));

revoke all on public.coach_settings, public.athlete_reports, public.week_passes, public.goal_races,
  public.push_tokens, public.notification_log from anon, authenticated;
grant select, insert, update on public.coach_settings to authenticated;
grant select on public.athlete_reports to authenticated;
grant insert (athlete_id, kind, note) on public.athlete_reports to authenticated;
grant update (acknowledged_at, resolved_at, coach_reply) on public.athlete_reports to authenticated;
grant select, insert, update, delete on public.week_passes to authenticated;
grant select, insert, update, delete on public.goal_races to authenticated;

/* A phone belongs to whoever signed in on it last. */
create or replace function public.register_push_token(p_token text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in to turn on notifications.';
  end if;
  insert into public.push_tokens (token, user_id)
  values (p_token, auth.uid())
  on conflict (token) do update set user_id = excluded.user_id;
end;
$$;

create or replace function public.remove_push_token(p_token text)
returns void
language sql
security definer
set search_path = public, pg_temp
as $$
  delete from public.push_tokens where token = p_token and user_id = auth.uid();
$$;

create or replace function public.count_phrase(p_count bigint, p_one text, p_many text)
returns text
language sql
immutable
as $$
  select p_count || ' ' || case when p_count = 1 then p_one else p_many end;
$$;

/*
 * Works out which coaches should get a notification now and records it, so calling this again
 * never repeats one. Run every 15 minutes by the coach-reminders function.
 *
 * - Injury and illness reports are sent at any hour and don't count towards the limit.
 * - Everything else waits outside 9 PM to 7 AM: at most two planning alerts and one summary a day.
 * - Health details stay out of the text because it shows on a locked phone.
 */
create or replace function public.claim_coach_notifications(p_now timestamptz default now())
returns table (coach_id uuid, kind text, title text, body text)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_coach public.coach_settings%rowtype;
  v_local timestamp;
  v_today date;
  v_next_week date;
  v_next_month date;
  v_names text[];
  v_count bigint;
  v_parts text[];
  v_release timestamptz;
  v_previous text;
begin
  for v_coach in
    select settings.* from public.coach_settings settings
    where exists (select 1 from public.push_tokens where user_id = settings.coach_id)
  loop
    v_local := p_now at time zone v_coach.time_zone;
    v_today := v_local::date;
    v_next_week := date_trunc('week', v_local)::date + 7;
    v_next_month := (date_trunc('month', v_local) + interval '1 month')::date;
    coach_id := v_coach.coach_id;

    with sent as (
      update public.athlete_reports reports
      set pushed_at = p_now
      from public.athletes
      where athletes.id = reports.athlete_id
        and athletes.coach_id = v_coach.coach_id
        and reports.kind in ('injury', 'illness')
        and reports.pushed_at is null
        and reports.acknowledged_at is null
        and reports.resolved_at is null
        and reports.created_at > p_now - interval '2 days'
      returning athletes.name
    )
    select array_agg(name order by name) into v_names from sent;
    if v_names is not null then
      kind := 'health';
      title := 'Health update';
      body := case when cardinality(v_names) = 1
        then v_names[1] || ' sent you a health update.'
        else v_names[1] || ' and ' || public.count_phrase(cardinality(v_names) - 1, 'other', 'others') || ' sent you a health update.'
      end;
      return next;
    end if;

    if v_local::time < '07:00' or v_local::time >= '21:00' then
      continue;
    end if;

    -- The weekly plan is about to open and someone has nothing in it.
    if v_coach.release_mode = 'weekly' then
      v_release := public.get_release_moment(v_next_week, 'weekly', v_coach.release_weekday, v_coach.release_time, v_coach.time_zone);
      if p_now < v_release and p_now >= v_release - interval '4 hours' then
        select count(*) into v_count
        from public.athletes
        where athletes.coach_id = v_coach.coach_id
          and not exists (
            select 1 from public.workouts
            where workouts.athlete_id = athletes.id
              and workouts.date between v_next_week and v_next_week + 6
          );
        if v_count > 0 and (
          select count(*) from public.notification_log log
          where log.coach_id = v_coach.coach_id and log.kind = 'planning' and log.local_date = v_today
        ) < 2 then
          kind := 'planning';
          title := 'Next week opens soon';
          body := public.count_phrase(v_count, 'athlete has', 'athletes have') || ' no plan yet. Athletes see next week at '
            || trim(to_char(v_release at time zone v_coach.time_zone, 'FMHH12:MI AM')) || '.';
          insert into public.notification_log (coach_id, key, kind, body, local_date)
          values (v_coach.coach_id, 'planning:' || v_next_week, kind, body, v_today)
          on conflict do nothing;
          if found then
            return next;
          end if;
        end if;
      end if;
    end if;

    if not v_coach.summary_enabled
      or v_local < v_today + v_coach.summary_time
      or v_local >= v_today + v_coach.summary_time + interval '3 hours'
      or exists (
        select 1 from public.notification_log log
        where log.coach_id = v_coach.coach_id and log.key = 'summary:' || v_today
      ) then
      continue;
    end if;

    v_parts := '{}';

    -- One missed run is normal. Two or more in a week is worth a look.
    select count(*) into v_count
    from (
      select athletes.id
      from public.athletes
      join public.workouts on workouts.athlete_id = athletes.id
      where athletes.coach_id = v_coach.coach_id
        and athletes.auth_user_id is not null
        and workouts.activity_type = 'run'
        and workouts.planned_miles is not null
        and workouts.completed_at is null
        and workouts.date >= v_today - 7
        and workouts.date < v_today
        and not exists (
          select 1 from public.athlete_reports reports
          where reports.athlete_id = athletes.id and reports.resolved_at is null
        )
        and not exists (
          select 1 from public.week_passes
          where week_passes.athlete_id = athletes.id
            and week_passes.week_start = date_trunc('week', workouts.date::timestamp)::date
        )
      group by athletes.id
      having count(*) >= 2
    ) missed;
    if v_count > 0 then
      v_parts := v_parts || (public.count_phrase(v_count, 'athlete has', 'athletes have') || ' missed 2 or more runs');
    end if;

    select count(*) into v_count
    from public.workouts
    join public.athletes on athletes.id = workouts.athlete_id
    where athletes.coach_id = v_coach.coach_id
      and workouts.effort = 5
      and workouts.completed_at > p_now - interval '1 day';
    if v_count > 0 then
      v_parts := v_parts || (public.count_phrase(v_count, 'run', 'runs') || ' felt all out');
    end if;

    select count(*) into v_count
    from public.workouts
    join public.athletes on athletes.id = workouts.athlete_id
    where athletes.coach_id = v_coach.coach_id
      and workouts.athlete_note <> ''
      and workouts.coach_reply = ''
      and workouts.date >= v_today - 7;
    if v_count > 0 then
      v_parts := v_parts || (public.count_phrase(v_count, 'note', 'notes') || ' to answer');
    end if;

    -- Asked for from Thursday, or in the last week of the month for coaches who plan monthly.
    if v_coach.planning_rhythm = 'weekly' and extract(isodow from v_today) >= 4 then
      select count(*) into v_count
      from public.athletes
      where athletes.coach_id = v_coach.coach_id
        and not exists (
          select 1 from public.workouts
          where workouts.athlete_id = athletes.id
            and workouts.date between v_next_week and v_next_week + 6
        );
      if v_count > 0 then
        v_parts := v_parts || (public.count_phrase(v_count, 'athlete needs', 'athletes need') || ' next week planned');
      end if;
    elsif v_coach.planning_rhythm = 'monthly' and v_today >= v_next_month - 7 then
      select count(*) into v_count
      from public.athletes
      where athletes.coach_id = v_coach.coach_id
        and not exists (
          select 1 from public.workouts
          where workouts.athlete_id = athletes.id
            and workouts.date >= v_next_month
            and workouts.date < v_next_month + interval '1 month'
        );
      if v_count > 0 then
        v_parts := v_parts || (public.count_phrase(v_count, 'athlete needs', 'athletes need') || ' next month planned');
      end if;
    end if;

    kind := 'summary';
    title := 'Your athletes today';
    body := array_to_string(v_parts, ' · ');

    -- Nothing to do, or nothing new since the last summary, means no notification.
    select log.body into v_previous
    from public.notification_log log
    where log.coach_id = v_coach.coach_id and log.kind = 'summary'
    order by log.local_date desc
    limit 1;
    insert into public.notification_log (coach_id, key, kind, body, local_date)
    values (v_coach.coach_id, 'summary:' || v_today, kind, body, v_today)
    on conflict do nothing;
    if found and body <> '' and body is distinct from v_previous then
      return next;
    end if;
  end loop;
end;
$$;

revoke all on function public.is_workout_released(public.workouts) from public, anon;
revoke all on function public.get_locked_workouts() from public, anon;
revoke all on function public.is_coach_of(uuid) from public, anon;
revoke all on function public.is_own_athlete(uuid) from public, anon;
revoke all on function public.register_push_token(text) from public, anon;
revoke all on function public.remove_push_token(text) from public, anon;
revoke all on function public.claim_coach_notifications(timestamptz) from public, anon, authenticated;
grant execute on function public.is_workout_released(public.workouts) to authenticated;
grant execute on function public.get_locked_workouts() to authenticated;
grant execute on function public.is_coach_of(uuid) to authenticated;
grant execute on function public.is_own_athlete(uuid) to authenticated;
grant execute on function public.register_push_token(text) to authenticated;
grant execute on function public.remove_push_token(text) to authenticated;
grant execute on function public.claim_coach_notifications(timestamptz) to service_role;
grant select, delete on public.push_tokens to service_role;
