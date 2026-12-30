create or replace function app_private.complete_room_after_score()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.room_id is not null and not exists (
    select 1 from public.room_participants rp
    join public.quiz_sessions qs on qs.id = rp.quiz_session_id
    where rp.room_id = new.room_id and rp.status = 'joined' and qs.status not in ('completed', 'cancelled')
  ) then
    update public.rooms set status = 'completed', ended_at = now()
    where id = new.room_id and status = 'active';
  end if;
  return new;
end;
$$;
revoke all on function app_private.complete_room_after_score() from public, anon, authenticated;
drop trigger if exists complete_room_after_score on public.scores;
create trigger complete_room_after_score after insert or update on public.scores
for each row execute function app_private.complete_room_after_score();
