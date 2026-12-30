alter table public.room_participants add column if not exists is_ready boolean not null default false;
create index if not exists room_participants_ready_idx on public.room_participants (room_id, status, is_ready);
