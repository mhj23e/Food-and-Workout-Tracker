-- Food & Fitness Tracker: initial schema, RLS, storage and invite-only sign-up.
-- Applied to the Supabase project through the Supabase connector (migration name: init).

-- ─────────────────────────────────────────────────────────────
-- Allowlist & profiles
-- ─────────────────────────────────────────────────────────────
create table public.allowed_emails (
  email text primary key check (email = lower(btrim(email)))
);
comment on table public.allowed_emails is 'Invite list. Only these emails can create an account. Rows are added with SQL or the Table Editor, not from the app.';

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  display_name text not null default '' check (char_length(display_name) <= 60),
  color text not null default '#ff375f' check (color ~ '^#[0-9a-f]{6}$'),
  timezone text check (timezone is null or char_length(timezone) <= 64),
  quiet_start time not null default '22:00',
  quiet_end time not null default '07:00',
  notify jsonb not null default '{"nudges":true,"comments":true,"reactions":true,"partner_logs":false,"reminders":true}',
  created_at timestamptz not null default now()
);

-- True when the signed-in user has a profile whose email is on the allowlist.
create or replace function public.is_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    join public.allowed_emails a on a.email = lower(p.email)
    where p.id = (select auth.uid())
  );
$$;
revoke all on function public.is_member() from public, anon;
grant execute on function public.is_member() to authenticated;

-- Invite-only: reject creating any auth user whose email is not on the allowlist.
-- Covers every sign-in method (Google, email code, magic link).
create or replace function public.enforce_allowed_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is null
     or not exists (select 1 from public.allowed_emails a where a.email = lower(new.email)) then
    raise exception 'EMAIL_NOT_ALLOWED: this app is invite-only'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.enforce_allowed_email() from public, anon, authenticated;

create trigger enforce_allowed_email
  before insert on auth.users
  for each row execute function public.enforce_allowed_email();

-- Create a profile on first sign-in, picking a color the other person isn't using.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  palette text[] := array['#ff375f','#0a84ff','#30d158','#bf5af2','#ff9f0a','#5ac8fa'];
  pick text;
  nm text;
begin
  select c into pick
  from unnest(palette) with ordinality as t(c, i)
  where c not in (select color from public.profiles)
  order by i
  limit 1;

  nm := coalesce(
    nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'name'), ''),
    split_part(new.email, '@', 1)
  );

  insert into public.profiles (id, email, display_name, color)
  values (new.id, lower(new.email), left(nm, 60), coalesce(pick, palette[1]))
  on conflict (id) do nothing;
  return new;
end;
$$;
revoke all on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ─────────────────────────────────────────────────────────────
-- Logs
-- ─────────────────────────────────────────────────────────────
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create table public.food_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  date date not null,
  time time,
  meal text not null default 'Snack' check (meal in ('Breakfast','Lunch','Dinner','Snack','Drink')),
  title text not null default '' check (char_length(title) <= 200),
  note text not null default '' check (char_length(note) <= 2000),
  calories int check (calories is null or calories between 0 and 20000),
  protein int check (protein is null or protein between 0 and 2000),
  photo_path text,
  ai_status text not null default 'none' check (ai_status in ('none','pending','done','failed')),
  ai jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index food_entries_user_date on public.food_entries (user_id, date);
create index food_entries_date on public.food_entries (date desc, time desc);
create trigger food_entries_updated before update on public.food_entries
  for each row execute function public.set_updated_at();

create table public.exercise_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  date date not null,
  time time,
  type text not null default 'Run' check (char_length(type) <= 40),
  minutes int check (minutes is null or minutes between 0 and 1440),
  intensity text not null default '' check (intensity in ('','Easy','Moderate','Hard')),
  distance numeric check (distance is null or distance >= 0),
  dist_unit text not null default 'mi' check (dist_unit in ('mi','km')),
  sets text not null default '' check (char_length(sets) <= 200),
  note text not null default '' check (char_length(note) <= 2000),
  photo_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index exercise_entries_user_date on public.exercise_entries (user_id, date);
create index exercise_entries_date on public.exercise_entries (date desc, time desc);
create trigger exercise_entries_updated before update on public.exercise_entries
  for each row execute function public.set_updated_at();

-- ─────────────────────────────────────────────────────────────
-- Goals
-- ─────────────────────────────────────────────────────────────
create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  description text not null default '' check (char_length(description) <= 2000),
  category text not null default 'habit' check (category in ('food','exercise','habit')),
  period text not null default 'daily' check (period in ('daily','weekly')),
  track text not null default 'manual' check (track in ('manual','workouts','minutes','meals')),
  target numeric check (target is null or target > 0),
  unit text not null default '' check (char_length(unit) <= 40),
  start_date date not null default current_date,
  end_date date,
  status text not null default 'active' check (status in ('active','completed','archived')),
  created_at timestamptz not null default now()
);
create index goals_user on public.goals (user_id, status);

create table public.goal_checkins (
  goal_id uuid not null references public.goals (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  date date not null,
  value numeric not null default 1 check (value >= 0),
  done boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (goal_id, date)
);
create index goal_checkins_user_date on public.goal_checkins (user_id, date);

-- ─────────────────────────────────────────────────────────────
-- Social
-- ─────────────────────────────────────────────────────────────
create table public.reactions (
  id uuid primary key default gen_random_uuid(),
  target_type text not null check (target_type in ('food','exercise','goal')),
  target_id uuid not null,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  emoji text not null check (emoji in ('❤️','🔥','💪','👏','😋')),
  created_at timestamptz not null default now(),
  unique (target_type, target_id, user_id)
);
create index reactions_target on public.reactions (target_type, target_id);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  target_type text not null check (target_type in ('food','exercise','goal')),
  target_id uuid not null,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index comments_target on public.comments (target_type, target_id, created_at);

-- When an entry or goal is deleted, its reactions and comments go too (for both people).
create or replace function public.delete_target_social()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.reactions where target_type = tg_argv[0] and target_id = old.id;
  delete from public.comments  where target_type = tg_argv[0] and target_id = old.id;
  return old;
end;
$$;
revoke all on function public.delete_target_social() from public, anon, authenticated;
create trigger food_entries_social_cleanup after delete on public.food_entries
  for each row execute function public.delete_target_social('food');
create trigger exercise_entries_social_cleanup after delete on public.exercise_entries
  for each row execute function public.delete_target_social('exercise');
create trigger goals_social_cleanup after delete on public.goals
  for each row execute function public.delete_target_social('goal');

create table public.nudges (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  to_user uuid not null references public.profiles (id) on delete cascade,
  message text not null check (char_length(btrim(message)) between 1 and 200),
  created_at timestamptz not null default now(),
  seen_at timestamptz,
  check (from_user <> to_user)
);
create index nudges_to_user on public.nudges (to_user, created_at desc);

-- ─────────────────────────────────────────────────────────────
-- Push & AI
-- ─────────────────────────────────────────────────────────────
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text not null default '',
  created_at timestamptz not null default now()
);
create index push_subscriptions_user on public.push_subscriptions (user_id);

create table public.weekly_summaries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  week_start date not null,
  body text not null,
  created_at timestamptz not null default now(),
  unique (user_id, week_start)
);

-- ─────────────────────────────────────────────────────────────
-- Grants: signed-out visitors get nothing; signed-in users go through RLS.
-- ─────────────────────────────────────────────────────────────
revoke all on all tables in schema public from anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke all on public.allowed_emails from authenticated;

-- Profiles are created by the trigger; users may edit only their own settings columns.
revoke insert, update, delete on public.profiles from authenticated;
grant update (display_name, color, timezone, quiet_start, quiet_end, notify) on public.profiles to authenticated;

-- The recipient of a nudge may only mark it seen.
revoke update on public.nudges from authenticated;
grant update (seen_at) on public.nudges to authenticated;

-- AI columns are written by the server, not the browser.
revoke update on public.food_entries from authenticated;
grant update (date, time, meal, title, note, calories, protein, photo_path) on public.food_entries to authenticated;

-- Weekly summaries are written by the cron job (service role) only.
revoke insert, update, delete on public.weekly_summaries from authenticated;

-- ─────────────────────────────────────────────────────────────
-- Row Level Security
-- ─────────────────────────────────────────────────────────────
alter table public.allowed_emails      enable row level security;
alter table public.profiles            enable row level security;
alter table public.food_entries        enable row level security;
alter table public.exercise_entries    enable row level security;
alter table public.goals               enable row level security;
alter table public.goal_checkins       enable row level security;
alter table public.reactions           enable row level security;
alter table public.comments            enable row level security;
alter table public.nudges              enable row level security;
alter table public.push_subscriptions  enable row level security;
alter table public.weekly_summaries    enable row level security;

-- allowed_emails: no client policies (read only by security-definer functions).

create policy "members read profiles" on public.profiles
  for select to authenticated using ((select public.is_member()));
create policy "update own profile" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()) and (select public.is_member()))
  with check (id = (select auth.uid()));

-- Owner-writes / members-read for the user-owned tables.
do $$
declare t text;
begin
  foreach t in array array['food_entries','exercise_entries','goals','reactions','comments'] loop
    execute format('create policy "members read" on public.%I for select to authenticated using ((select public.is_member()))', t);
    execute format('create policy "insert own" on public.%I for insert to authenticated with check (user_id = (select auth.uid()) and (select public.is_member()))', t);
    execute format('create policy "update own" on public.%I for update to authenticated using (user_id = (select auth.uid()) and (select public.is_member())) with check (user_id = (select auth.uid()))', t);
    execute format('create policy "delete own" on public.%I for delete to authenticated using (user_id = (select auth.uid()) and (select public.is_member()))', t);
  end loop;
end $$;

-- Check-ins: same, and only against your own goals.
create policy "members read" on public.goal_checkins
  for select to authenticated using ((select public.is_member()));
create policy "insert own" on public.goal_checkins
  for insert to authenticated
  with check (
    user_id = (select auth.uid()) and (select public.is_member())
    and exists (select 1 from public.goals g where g.id = goal_id and g.user_id = (select auth.uid()))
  );
create policy "update own" on public.goal_checkins
  for update to authenticated
  using (user_id = (select auth.uid()) and (select public.is_member()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.goals g where g.id = goal_id and g.user_id = (select auth.uid()))
  );
create policy "delete own" on public.goal_checkins
  for delete to authenticated using (user_id = (select auth.uid()) and (select public.is_member()));

-- Nudges: both people read; send as yourself; the recipient marks seen.
create policy "members read" on public.nudges
  for select to authenticated using ((select public.is_member()));
create policy "send as self" on public.nudges
  for insert to authenticated
  with check (from_user = (select auth.uid()) and (select public.is_member()));
create policy "recipient marks seen" on public.nudges
  for update to authenticated
  using (to_user = (select auth.uid()) and (select public.is_member()))
  with check (to_user = (select auth.uid()));

-- Push subscriptions are private to their owner (the server reads them with the service role).
create policy "own subscriptions" on public.push_subscriptions
  for all to authenticated
  using (user_id = (select auth.uid()) and (select public.is_member()))
  with check (user_id = (select auth.uid()) and (select public.is_member()));

create policy "members read" on public.weekly_summaries
  for select to authenticated using ((select public.is_member()));

-- ─────────────────────────────────────────────────────────────
-- Storage: private meal-photos bucket, {user_id}/{uuid}.jpg
-- ─────────────────────────────────────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('meal-photos', 'meal-photos', false, 10485760,
        array['image/jpeg','image/png','image/webp','image/gif','image/heic','image/heif'])
on conflict (id) do nothing;

create policy "members read meal photos" on storage.objects
  for select to authenticated
  using (bucket_id = 'meal-photos' and (select public.is_member()));
create policy "upload own meal photos" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'meal-photos' and (select public.is_member())
              and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "update own meal photos" on storage.objects
  for update to authenticated
  using (bucket_id = 'meal-photos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'meal-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "delete own meal photos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'meal-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ─────────────────────────────────────────────────────────────
-- Realtime (used from milestone 4)
-- ─────────────────────────────────────────────────────────────
alter publication supabase_realtime add table
  public.profiles, public.food_entries, public.exercise_entries, public.goals,
  public.goal_checkins, public.reactions, public.comments, public.nudges;
