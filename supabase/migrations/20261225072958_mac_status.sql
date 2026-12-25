-- Feature 3: show whether the Mac is online, and let its owner disconnect it.
alter table public.computers add column last_seen_at timestamptz;
alter table public.app_settings
  add column heartbeat_seconds integer not null default 30 check (heartbeat_seconds > 0),
  add column offline_after_seconds integer not null default 90,
  add check (offline_after_seconds > heartbeat_seconds);
alter table public.app_settings alter column heartbeat_seconds drop default, alter column offline_after_seconds drop default;

-- The helper says it is here. Returns how long to wait before saying so again, or null once disconnected.
create function public.report_in() returns integer
language plpgsql security definer set search_path = '' as $$
begin
  update public.computers set last_seen_at = now() where helper_id = auth.uid();
  if not found then return null; end if;
  return (select heartbeat_seconds from public.app_settings);
end $$;

-- The server's clock decides, so a wrong clock on a phone or Mac changes nothing.
create function public.my_computer() returns table (name text, online boolean)
language sql stable security definer set search_path = '' as $$
  select c.name, coalesce(c.last_seen_at > now() - make_interval(secs => s.offline_after_seconds), false)
  from public.computers c cross join public.app_settings s
  where c.owner_id = auth.uid();
$$;

revoke execute on function public.report_in(), public.my_computer() from public, anon;
grant execute on function public.report_in(), public.my_computer() to authenticated;

grant delete on public.computers to authenticated;
create policy "owner disconnects the computer" on public.computers for delete to authenticated
  using ((select auth.uid()) = owner_id);
