alter table public.room_participants
  add column if not exists quiz_session_id uuid references public.quiz_sessions(id) on delete set null;

create index if not exists room_participants_room_status_idx
  on public.room_participants (room_id, status);

create schema if not exists app_private;
revoke all on schema app_private from public, anon, authenticated;

create or replace function app_private.enforce_room_capacity()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  capacity integer;
  active_count integer;
  room_status public.room_status;
begin
  select max_players, status into capacity, room_status
  from public.rooms where id = new.room_id for update;

  if room_status <> 'waiting' then
    raise exception 'room_not_waiting';
  end if;

  select count(*) into active_count
  from public.room_participants
  where room_id = new.room_id and status = 'joined';

  if active_count >= capacity then
    raise exception 'room_full';
  end if;
  return new;
end;
$$;

revoke all on function app_private.enforce_room_capacity() from public, anon, authenticated;

create or replace function app_private.is_room_member(target_room_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select (select auth.uid()) is not null and exists (
    select 1 from public.room_participants
    where room_id = target_room_id
      and user_id = (select auth.uid())
      and status = 'joined'
  );
$$;

revoke all on function app_private.is_room_member(uuid) from public, anon;
grant usage on schema app_private to authenticated;
grant execute on function app_private.is_room_member(uuid) to authenticated;

drop trigger if exists enforce_room_capacity on public.room_participants;
create trigger enforce_room_capacity
before insert on public.room_participants
for each row execute function app_private.enforce_room_capacity();

alter table public.rooms enable row level security;
alter table public.room_participants enable row level security;
alter table public.scores enable row level security;

drop policy if exists "room participants can read rooms" on public.rooms;
create policy "room participants can read rooms"
on public.rooms for select to authenticated
using (
  host_user_id = (select auth.uid())
  or app_private.is_room_member(rooms.id)
);

drop policy if exists "participants can read room participants" on public.room_participants;
create policy "participants can read room participants"
on public.room_participants for select to authenticated
using (
  app_private.is_room_member(room_participants.room_id)
);

drop policy if exists "users can read own scores" on public.scores;
drop policy if exists "room participants can read scores" on public.scores;
create policy "room participants can read scores"
on public.scores for select to authenticated
using (
  user_id = (select auth.uid())
  or (
    room_id is not null
    and app_private.is_room_member(scores.room_id)
  )
);

grant select on public.rooms, public.room_participants, public.scores to authenticated;

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'rooms') then
    alter publication supabase_realtime add table public.rooms;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'room_participants') then
    alter publication supabase_realtime add table public.room_participants;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'scores') then
    alter publication supabase_realtime add table public.scores;
  end if;
end $$;
