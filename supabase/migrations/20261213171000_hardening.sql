-- Move is_member() out of the API-exposed schema and index remaining foreign keys.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

alter function public.is_member() set schema private;
revoke all on function private.is_member() from public, anon;
grant execute on function private.is_member() to authenticated;

create index if not exists comments_user on public.comments (user_id);
create index if not exists nudges_from_user on public.nudges (from_user);
create index if not exists reactions_user on public.reactions (user_id);
