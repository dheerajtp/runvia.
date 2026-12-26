-- Feature 12: the phones that get an alert when a task needs their owner.
-- No policy and no grant: only the functions below reach it.
create table public.phones (
  token text primary key check (char_length(token) <= 200 and token ~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]+\]$'),
  owner_id uuid not null references auth.users (id) on delete cascade,
  session_id uuid not null unique, -- the sign-in it was saved from; no foreign key, auth.sessions belongs to Supabase
  created_at timestamptz not null default now()
);
create index on public.phones (owner_id);
alter table public.phones enable row level security;
revoke all on public.phones from anon, authenticated;

-- False for a bad address or a sign-in that has ended; nothing changes then.
create function public.save_phone(token text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  session uuid := (auth.jwt() ->> 'session_id')::uuid;
begin
  if not exists (select 1 from auth.sessions s where s.id = session and s.user_id = auth.uid()) then return false; end if;
  -- One save at a time, so two at the same moment cannot collide. Reading is not held up.
  lock table public.phones in share row exclusive mode;
  delete from public.phones p
  where p.session_id = session or p.token = save_phone.token
    or (p.owner_id = auth.uid() and not exists (select 1 from auth.sessions s where s.id = p.session_id));
  insert into public.phones (token, owner_id, session_id) values (save_phone.token, auth.uid(), session);
  return true;
exception when check_violation or not_null_violation then
  return false; -- the table refused the address, and the delete above is undone
end $$;

-- Only the connected helper gets any, and only its owner's phones that are still signed in.
create function public.phones_to_alert() returns setof text
language sql stable security definer set search_path = '' as $$
  select p.token
  from public.phones p
  join public.computers c on c.owner_id = p.owner_id
  join auth.sessions s on s.id = p.session_id
  where c.helper_id = auth.uid();
$$;

revoke execute on function public.save_phone(text), public.phones_to_alert() from public, anon, authenticated;
grant execute on function public.save_phone(text), public.phones_to_alert() to authenticated;
