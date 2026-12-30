-- Online duel V5 — real opponents in the VictoryCeremony.
-- 1. Each profile stores its original avatar spec (six bounded indexes) so opponents see the real
--    avatar in the room lobby and the ceremony. Writes go through the save-my-avatar Edge Function
--    (user id taken from the JWT, service role); the shape is also enforced here as defense in depth.
-- 2. No new client write path is opened: scores, answers and standings stay server-authoritative.

alter table public.profiles add column if not exists avatar jsonb;

alter table public.profiles drop constraint if exists profiles_avatar_shape;
alter table public.profiles add constraint profiles_avatar_shape check (
  avatar is null or (
    jsonb_typeof(avatar) = 'object'
    and (avatar->>'hair') ~ '^[0-4]$'
    and (avatar->>'hairColor') ~ '^[0-7]$'
    and (avatar->>'skin') ~ '^[0-3]$'
    and (avatar->>'eyes') ~ '^[0-5]$'
    and (avatar->>'accessory') ~ '^[0-5]$'
    and (avatar->>'outfit') ~ '^[0-5]$'
  )
);

comment on column public.profiles.avatar is 'Original avatar spec: hair 0-4, hairColor 0-7, skin 0-3, eyes 0-5, accessory 0-5, outfit 0-5. Written only by the save-my-avatar Edge Function; bounded by profiles_avatar_shape.';

-- Players may read each other's profile rows through the room payloads (service role). The avatar
-- column is not a new source of truth for anything scored: it is cosmetic and validated above.
