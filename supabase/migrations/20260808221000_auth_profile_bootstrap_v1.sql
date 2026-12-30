create or replace function public.handle_new_auth_user()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into public.users (id,email,auth_provider,role,is_guest,status)
  values (new.id,new.email,'email','player',false,'active')
  on conflict (id) do nothing;
  insert into public.profiles (user_id,username)
  values (new.id,'Challenger_' || left(replace(new.id::text,'-',''),8))
  on conflict (user_id) do nothing;
  insert into public.subscriptions (user_id,plan,status)
  values (new.id,'free','active')
  on conflict (user_id) do nothing;
  return new;
end;
$$;
revoke all on function public.handle_new_auth_user() from public, anon, authenticated;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_auth_user();
