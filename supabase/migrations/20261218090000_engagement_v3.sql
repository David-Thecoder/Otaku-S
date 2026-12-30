-- Jump Star Quiz — Engagement V3 (18 Dec 2026)
-- Server-side companion for the retention layer: daily streak counters + community chat tables.
-- Deliberately does not touch scores, answers, ranking rules or quiz scoring contracts.
-- Apply this migration before deploying the updated finish-quiz-session function.

-- ── 1. Profile streak counters ───────────────────────────────────────────────
alter table public.profiles
  add column if not exists streak_current integer not null default 0,
  add column if not exists streak_best integer not null default 0,
  add column if not exists streak_freezes integer not null default 1,
  add column if not exists last_streak_day date;

comment on column public.profiles.streak_current is 'Current daily activity streak (UTC days), advanced only through apply_daily_streak/touch_daily_streak.';
comment on column public.profiles.streak_best is 'Highest daily activity streak reached by the player.';
comment on column public.profiles.streak_freezes is 'Streak freezes available to bridge missed UTC days.';
comment on column public.profiles.last_streak_day is 'UTC day of the last counted activity.';

-- ── 2. Server-authoritative daily streak transition ──────────────────────────
-- Mirrors src/features/retention/engine.ts touchStreak():
--   * same day        -> no change
--   * next day        -> current + 1
--   * gap of N days   -> consumes N-1 freezes and still gains +1 if enough freezes exist
--   * otherwise       -> resets to 1
-- At most one increment per UTC day, even if two quizzes finish the same day.
create or replace function public.apply_daily_streak(p_user_id uuid)
returns table (
  current_streak integer,
  best_streak integer,
  freezes integer,
  active_today boolean,
  freeze_used integer,
  broken boolean
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_today date := (now() at time zone 'utc')::date;
  v_current integer;
  v_best integer;
  v_freeze integer;
  v_last date;
  v_next integer;
  v_used integer := 0;
  v_broken boolean := false;
  v_gap integer;
begin
  if p_user_id is null then
    raise exception 'USER_REQUIRED' using errcode = '22004';
  end if;

  select p.streak_current, p.streak_best, p.streak_freezes, p.last_streak_day
    into v_current, v_best, v_freeze, v_last
    from public.profiles p
   where p.user_id = p_user_id
   for update;

  if not found then
    raise exception 'PROFILE_NOT_FOUND' using errcode = 'P0002';
  end if;

  if v_last = v_today then
    return query select v_current, v_best, v_freeze, true, 0, false;
    return;
  end if;

  if v_last is null then
    v_next := 1;
  else
    v_gap := v_today - v_last;
    if v_gap <= 0 then
      -- Defensive: never let a clock anomaly hand out extra streak days.
      return query select v_current, v_best, v_freeze, true, 0, false;
      return;
    elsif v_gap = 1 then
      v_next := v_current + 1;
    elsif v_freeze >= v_gap - 1 then
      v_used := v_gap - 1;
      v_next := v_current + 1;
    else
      v_broken := v_current > 0;
      v_next := 1;
    end if;
  end if;

  v_best := greatest(v_best, v_next);
  v_freeze := greatest(0, v_freeze - v_used);

  update public.profiles p
     set streak_current = v_next,
         streak_best = v_best,
         streak_freezes = v_freeze,
         last_streak_day = v_today
   where p.user_id = p_user_id;

  return query select v_next, v_best, v_freeze, true, v_used, v_broken;
end;
$$;

-- Authenticated wrapper: always acts on the caller from the JWT, never on a supplied user id.
create or replace function public.touch_daily_streak()
returns table (
  current_streak integer,
  best_streak integer,
  freezes integer,
  active_today boolean,
  freeze_used integer,
  broken boolean
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'UNAUTHORIZED' using errcode = '28000';
  end if;
  return query select * from public.apply_daily_streak(v_uid);
end;
$$;

revoke all on function public.apply_daily_streak(uuid) from public, anon, authenticated;
grant execute on function public.apply_daily_streak(uuid) to service_role;
revoke all on function public.touch_daily_streak() from public, anon;
grant execute on function public.touch_daily_streak() to authenticated;

-- ── 3. Community messages & reactions ────────────────────────────────────────
create table if not exists public.community_messages (
  id uuid primary key default gen_random_uuid(),
  channel text not null check (channel in ('general', 'theories', 'memes', 'entraide', 'events')),
  author_id uuid not null references auth.users(id) on delete cascade,
  author_name text not null check (char_length(btrim(author_name)) between 1 and 40),
  body text not null check (char_length(btrim(body)) between 1 and 280),
  has_spoiler boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists community_messages_channel_created_idx
  on public.community_messages (channel, created_at desc);

create table if not exists public.community_reactions (
  message_id uuid not null references public.community_messages(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  emoji text not null check (char_length(emoji) between 1 and 16),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id, emoji)
);

create index if not exists community_reactions_message_idx
  on public.community_reactions (message_id);

-- Identity and spoiler markers are derived server-side; clients cannot spoof another author.
create or replace function app_private.prepare_community_message()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := (select auth.uid());
  v_name text;
  v_markers integer;
begin
  if v_uid is null then
    raise exception 'UNAUTHORIZED' using errcode = '28000';
  end if;

  select left(coalesce(nullif(btrim(p.username), ''), 'Otaku'), 40)
    into v_name
    from public.profiles p
   where p.user_id = v_uid;

  new.author_id := v_uid;
  new.author_name := coalesce(v_name, 'Otaku');
  new.body := btrim(new.body);
  v_markers := (length(new.body) - length(replace(new.body, '||', ''))) / 2;
  if v_markers % 2 <> 0 then
    raise exception 'SPOILER_MARKERS_UNBALANCED' using errcode = '22023';
  end if;
  new.has_spoiler := v_markers >= 2;
  return new;
end;
$$;

revoke all on function app_private.prepare_community_message() from public, anon, authenticated;

drop trigger if exists prepare_community_message on public.community_messages;
create trigger prepare_community_message
before insert on public.community_messages
for each row execute function app_private.prepare_community_message();

alter table public.community_messages enable row level security;
alter table public.community_reactions enable row level security;

revoke all on public.community_messages, public.community_reactions from anon, authenticated;
grant select, insert, delete on public.community_messages, public.community_reactions to authenticated;

drop policy if exists "signed-in players can read community messages" on public.community_messages;
create policy "signed-in players can read community messages"
on public.community_messages for select to authenticated
using (true);

drop policy if exists "players post community messages as themselves" on public.community_messages;
create policy "players post community messages as themselves"
on public.community_messages for insert to authenticated
with check (author_id = (select auth.uid()));

drop policy if exists "authors delete their own community messages" on public.community_messages;
create policy "authors delete their own community messages"
on public.community_messages for delete to authenticated
using (author_id = (select auth.uid()));

drop policy if exists "signed-in players can read community reactions" on public.community_reactions;
create policy "signed-in players can read community reactions"
on public.community_reactions for select to authenticated
using (true);

drop policy if exists "players react as themselves" on public.community_reactions;
create policy "players react as themselves"
on public.community_reactions for insert to authenticated
with check (user_id = (select auth.uid()));

drop policy if exists "players remove their own reactions" on public.community_reactions;
create policy "players remove their own reactions"
on public.community_reactions for delete to authenticated
using (user_id = (select auth.uid()));

-- Realtime: new messages, reactions and deletions stream to signed-in clients (RLS still applies).
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'community_messages') then
    alter publication supabase_realtime add table public.community_messages;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'community_reactions') then
    alter publication supabase_realtime add table public.community_reactions;
  end if;
end $$;
