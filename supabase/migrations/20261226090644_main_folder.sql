-- Feature 17: ask from the phone for another main folder. It changes only after a "yes" on the Mac.
alter table public.app_settings add column main_folder_seconds integer not null default 600 check (main_folder_seconds > 0);
alter table public.app_settings alter column main_folder_seconds drop default;

-- Names only, never paths. One request at a time, so it lives on the computer; "owner or helper reads" covers these too.
alter table public.computers
  add column home_folders jsonb check (jsonb_typeof(home_folders) = 'array'),
  add column main_folder text,
  add column main_request_id uuid, -- chosen by the app, so a retry cannot ask twice
  add column main_request_folder text,
  add column main_request_at timestamptz,
  add column main_request_state text check (main_request_state in ('waiting', 'taken', 'yes', 'no'));

-- Null when sent, else why not. The same id again counts as sent, however late, and changes nothing.
create function public.send_main_folder(request uuid, folder text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  settings public.app_settings;
  mac public.computers;
begin
  select * into strict settings from public.app_settings;
  -- The lock makes a second send at the same moment wait, then see the first one.
  select * into mac from public.computers c where c.owner_id = auth.uid() for update;
  if not found or request is null or not coalesce(mac.home_folders @> to_jsonb(folder), false) then return 'invalid'; end if;
  if mac.main_request_id = request then return null; end if;
  if coalesce(mac.last_seen_at <= now() - make_interval(secs => settings.offline_after_seconds), true) then return 'offline'; end if;
  if mac.main_request_state = 'taken' and mac.main_request_at > now() - make_interval(secs => settings.main_folder_seconds) then return 'busy'; end if;

  update public.computers c
  set main_request_id = request, main_request_folder = folder, main_request_at = now(), main_request_state = 'waiting'
  where c.owner_id = mac.owner_id;
  return null;
end $$;

create function public.my_main_folder() returns table (folder text, choices jsonb, request uuid, wanted text, state text, valid_seconds integer)
language sql stable security definer set search_path = '' as $$
  select c.main_folder, c.home_folders, c.main_request_id, c.main_request_folder,
    case when c.main_request_state in ('yes', 'no') then c.main_request_state
      when c.main_request_at <= now() - make_interval(secs => s.main_folder_seconds) then 'no_answer'
      when c.main_request_state = 'taken' then 'waiting'
      else c.main_request_state end,
    s.main_folder_seconds
  from public.computers c cross join public.app_settings s
  where c.owner_id = auth.uid();
$$;

-- Only the connected helper, as are the three below. False when a value is not usable; nothing is stored then.
create function public.publish_main_folder(main text, names jsonb) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if jsonb_typeof(names) is distinct from 'array' or coalesce(char_length(main), 0) not between 1 and 1000 then return false; end if;
  update public.computers c set main_folder = main, home_folders = names
  from public.app_settings s
  where c.helper_id = auth.uid() and char_length(names::text) <= s.request_max_chars
    and not exists (select 1 from jsonb_array_elements(names) n where jsonb_typeof(n) <> 'string');
  return found;
end $$;

create function public.waiting_main_folder() returns table (id uuid, folder text)
language sql stable security definer set search_path = '' as $$
  select c.main_request_id, c.main_request_folder
  from public.computers c cross join public.app_settings s
  where c.helper_id = auth.uid() and c.main_request_state = 'waiting'
    and c.main_request_at > now() - make_interval(secs => s.main_folder_seconds);
$$;

-- True once: a second call at the same moment waits for the first and then finds it taken.
create function public.claim_main_folder(request uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update public.computers c set main_request_state = 'taken'
  from public.app_settings s
  where c.helper_id = auth.uid() and c.main_request_id = request and c.main_request_state = 'waiting'
    and c.main_request_at > now() - make_interval(secs => s.main_folder_seconds);
  return found;
end $$;

-- No time limit here: once taken, the Mac may already have saved the change.
create function public.finish_main_folder(request uuid, changed boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update public.computers c set main_request_state = case when changed then 'yes' else 'no' end
  where c.helper_id = auth.uid() and c.main_request_id = request
    and case when changed then c.main_request_state in ('taken', 'yes') else c.main_request_state in ('waiting', 'taken', 'no') end;
  return found;
end $$;

-- As before, and a restart also clears the main folder, its choices and its request.
create or replace function public.stop_leftover_tasks() returns void
language sql security definer set search_path = '' as $$
  update public.tasks t set status = 'stopped', updated_at = now()
  from public.computers c
  where t.owner_id = c.owner_id and c.helper_id = auth.uid() and t.status in ('working', 'waiting');
  delete from public.task_messages m using public.tasks t, public.computers c
  where m.task_id = t.id and t.owner_id = c.owner_id and c.helper_id = auth.uid();
  update public.tasks t set can_follow_up = false
  from public.computers c
  where t.owner_id = c.owner_id and c.helper_id = auth.uid() and t.can_follow_up;
  update public.start_requests r set state = 'failed', error = 'no_answer', prompt = null
  from public.computers c
  where r.owner_id = c.owner_id and c.helper_id = auth.uid() and r.state in ('waiting', 'taken');
  update public.computers set folders = null, home_folders = null, main_folder = null,
    main_request_id = null, main_request_folder = null, main_request_at = null, main_request_state = null
  where helper_id = auth.uid();
$$;

revoke execute on function public.send_main_folder(uuid, text), public.my_main_folder(), public.publish_main_folder(text, jsonb),
  public.waiting_main_folder(), public.claim_main_folder(uuid), public.finish_main_folder(uuid, boolean) from public, anon, authenticated;
grant execute on function public.send_main_folder(uuid, text), public.my_main_folder(), public.publish_main_folder(text, jsonb),
  public.waiting_main_folder(), public.claim_main_folder(uuid), public.finish_main_folder(uuid, boolean) to authenticated;
