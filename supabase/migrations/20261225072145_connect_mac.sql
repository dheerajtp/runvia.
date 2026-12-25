-- Feature 2: connect a Mac with a short code.
create table public.app_settings (
  id boolean primary key default true check (id), -- one row only
  pairing_code_seconds integer not null check (pairing_code_seconds > 0),
  pairing_code_length integer not null check (pairing_code_length between 8 and 32)
);
insert into public.app_settings (pairing_code_seconds, pairing_code_length) values (600, 8);

-- One Mac per account for now: the owner is the key.
create table public.computers (
  owner_id uuid primary key references auth.users (id) on delete cascade,
  helper_id uuid not null unique references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  connected_at timestamptz not null default now()
);

create table public.pairing_codes (
  owner_id uuid primary key references auth.users (id) on delete cascade,
  code_hash text not null unique,
  expires_at timestamptz not null
);

alter table public.app_settings enable row level security;
alter table public.computers enable row level security;
alter table public.pairing_codes enable row level security;
revoke all on public.app_settings, public.computers, public.pairing_codes from anon, authenticated;
-- The other two tables have no policy and no grant: only the functions below reach them.
grant select on public.computers to authenticated;
create policy "owner or helper reads the computer" on public.computers for select to authenticated
  using ((select auth.uid()) in (owner_id, helper_id));

-- A signed-in person asks for a code. A new one replaces the old one.
create function public.create_pairing_code() returns table (code text, valid_seconds integer)
language plpgsql security definer set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- 32 characters, so a random byte spreads evenly
  settings public.app_settings;
  made text := '';
  bytes bytea;
begin
  if auth.uid() is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into strict settings from public.app_settings;
  bytes := extensions.gen_random_bytes(settings.pairing_code_length);
  for i in 0..settings.pairing_code_length - 1 loop
    made := made || substr(alphabet, get_byte(bytes, i) % 32 + 1, 1);
  end loop;
  insert into public.pairing_codes as p (owner_id, code_hash, expires_at)
  values (auth.uid(), encode(sha256(convert_to(made, 'UTF8')), 'hex'), now() + make_interval(secs => settings.pairing_code_seconds))
  on conflict (owner_id) do update set code_hash = excluded.code_hash, expires_at = excluded.expires_at;
  return query select made, settings.pairing_code_seconds;
end $$;

-- The helper (an anonymous identity) asks whose code this is, before it connects.
create function public.check_pairing_code(entered text) returns text
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return (
    select u.email::text from public.pairing_codes p join auth.users u on u.id = p.owner_id
    where p.code_hash = encode(sha256(convert_to(upper(regexp_replace(entered, '[^a-zA-Z0-9]', '', 'g')), 'UTF8')), 'hex')
      and p.expires_at > now()
  );
end $$;

create function public.claim_pairing_code(entered text, computer_name text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  owner uuid;
begin
  if auth.uid() is null or not coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  -- Deleting it first is what makes a code work only once.
  delete from public.pairing_codes
  where code_hash = encode(sha256(convert_to(upper(regexp_replace(entered, '[^a-zA-Z0-9]', '', 'g')), 'UTF8')), 'hex')
    and expires_at > now()
  returning owner_id into owner;
  if owner is null then return false; end if;
  delete from public.computers where owner_id = owner or helper_id = auth.uid();
  insert into public.computers (owner_id, helper_id, name) values (owner, auth.uid(), left(computer_name, 100));
  return true;
end $$;

revoke execute on function public.create_pairing_code(), public.check_pairing_code(text), public.claim_pairing_code(text, text) from public, anon;
grant execute on function public.create_pairing_code(), public.check_pairing_code(text), public.claim_pairing_code(text, text) to authenticated;

create extension if not exists pgtap with schema extensions;
