-- Current daily streak per goal, over all history (not just loaded months).
-- "Today" is each goal owner's local date from their profile timezone.
-- A day counts when the goal's value reaches its target; the streak runs back from
-- today, or from yesterday if today isn't met yet.
create or replace function public.goal_streaks()
returns table (goal_id uuid, streak int)
language sql
stable
security invoker
set search_path = ''
as $$
  with g as (
    select g.id, g.user_id, g.track, g.unit, g.start_date,
           (now() at time zone coalesce(p.timezone, 'UTC'))::date as today,
           case when g.track = 'manual' and g.unit = '' then 1
                else greatest(1, coalesce(g.target, 1)) end as tgt
    from public.goals g
    join public.profiles p on p.id = g.user_id
    where g.period = 'daily'
  ),
  vals as (
    select g.id as goal_id, c.date,
           case when g.unit <> '' then c.value when c.done then 1 else 0 end as v
    from g join public.goal_checkins c on c.goal_id = g.id
    where g.track = 'manual'
    union all
    select g.id, e.date, count(*) from g join public.exercise_entries e on e.user_id = g.user_id
    where g.track = 'workouts' group by g.id, e.date
    union all
    select g.id, e.date, coalesce(sum(e.minutes), 0) from g join public.exercise_entries e on e.user_id = g.user_id
    where g.track = 'minutes' group by g.id, e.date
    union all
    select g.id, f.date, count(*) from g join public.food_entries f on f.user_id = g.user_id
    where g.track = 'meals' group by g.id, f.date
  ),
  met as (
    select v.goal_id, v.date
    from vals v join g on g.id = v.goal_id
    where v.v >= g.tgt and v.date >= g.start_date and v.date <= g.today
  ),
  islands as (
    select goal_id, date,
           date - (row_number() over (partition by goal_id order by date))::int as grp
    from met
  ),
  runs as (
    select goal_id, max(date) as last_day, count(*)::int as n
    from islands group by goal_id, grp
  )
  select g.id,
         coalesce((select r.n from runs r
                   where r.goal_id = g.id and r.last_day in (g.today, g.today - 1)
                   order by r.last_day desc limit 1), 0)
  from g;
$$;
revoke all on function public.goal_streaks() from public, anon;
grant execute on function public.goal_streaks() to authenticated;
