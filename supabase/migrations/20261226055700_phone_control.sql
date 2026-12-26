-- Features 13, 15 and 16: long requests, and starting tasks and projects from the phone.
alter table public.app_settings
  add column request_max_chars integer not null default 50000 check (request_max_chars > 0),
  add column start_request_seconds integer not null default 60 check (start_request_seconds > 0);
alter table public.app_settings alter column request_max_chars drop default, alter column start_request_seconds drop default;

-- Requests and questions get their own, larger limit. Only the limit changes in these three.
create or replace function public.ask_permission(request uuid, task uuid, title text, detail text) returns void
language sql security definer set search_path = '' as $$
  insert into public.permission_requests (id, task_id, title, detail, whole)
  select ask_permission.request, t.id, left(ask_permission.title, 200),
    left(ask_permission.detail, s.request_max_chars), char_length(ask_permission.detail) <= s.request_max_chars
  from public.tasks t
  join public.computers c on c.owner_id = t.owner_id
  cross join public.app_settings s
  where t.id = ask_permission.task and c.helper_id = auth.uid()
  on conflict (id) do nothing;
$$;

create or replace function public.ask_question(request uuid, task uuid, questions jsonb) returns boolean
language sql security definer set search_path = '' as $$
  with fits as (
    select char_length(ask_question.questions::text) <= s.request_max_chars as ok from public.app_settings s
  ), added as (
    insert into public.permission_requests (id, task_id, title, detail, whole, questions)
    select ask_question.request, t.id, 'Question', 'Question', false, ask_question.questions
    from public.tasks t
    join public.computers c on c.owner_id = t.owner_id
    cross join fits
    where t.id = ask_question.task and c.helper_id = auth.uid() and fits.ok
    on conflict (id) do nothing
  )
  select ok from fits;
$$;

create or replace function public.answer_question(request uuid, replies jsonb) returns boolean
language sql security definer set search_path = '' as $$
  with done as (
    update public.permission_requests p set answer = 'reply', replies = answer_question.replies, answered_at = now()
    from public.tasks t, public.app_settings s
    where p.id = answer_question.request and t.id = p.task_id and t.owner_id = auth.uid() and t.status = 'waiting'
      and (p.answered_at is null or p.answered_at <= now() - make_interval(secs => s.permission_answer_seconds))
      and case when p.questions is not null and jsonb_typeof(answer_question.replies) = 'array'
        then jsonb_array_length(answer_question.replies) = jsonb_array_length(p.questions)
          and char_length(answer_question.replies::text) <= s.request_max_chars
        else false end
    returning 1
  )
  select exists (select 1 from done);
$$;

-- Names of the projects on the Mac, never paths. Null until the helper has published them.
alter table public.computers add column folders jsonb check (jsonb_typeof(folders) = 'array');

-- What the phone asks the Mac to start or create. Rows go only when the Mac is disconnected: a deleted id could start twice.
-- No policy and no grant: only the functions below reach it.
create table public.start_requests (
  id uuid primary key, -- chosen by the app, so a retry cannot start it twice
  owner_id uuid not null references public.computers (owner_id) on delete cascade,
  folder text not null check (char_length(folder) between 1 and 100),
  tool text check (tool in ('claude', 'codex')), -- null means "create project"
  prompt text,
  trust boolean,
  state text not null default 'waiting' check (state in ('waiting', 'taken', 'done', 'failed')),
  error text,
  task_id uuid references public.tasks (id) on delete set null,
  created_at timestamptz not null default now()
);
create unique index on public.start_requests (owner_id) where state in ('waiting', 'taken'); -- one open request each
alter table public.start_requests enable row level security;
revoke all on public.start_requests from anon, authenticated;

-- Null when sent, else why not. The same id again counts as sent, however late, and adds nothing.
create function public.send_start_request(request uuid, folder text, tool text default null, prompt text default null, trust boolean default null) returns text
language plpgsql security definer set search_path = '' as $$
declare
  settings public.app_settings;
  mac public.computers;
  request_owner uuid;
begin
  select * into strict settings from public.app_settings;
  select * into mac from public.computers c where c.owner_id = auth.uid();
  if not found or request is null or coalesce(char_length(send_start_request.folder), 0) not between 1 and 100
    or (case when send_start_request.tool is null
      then send_start_request.prompt is not null or send_start_request.trust is not null
      else send_start_request.tool not in ('claude', 'codex')
        or coalesce(btrim(send_start_request.prompt, E' \t\r\n'), '') = ''
        or char_length(send_start_request.prompt) > settings.entry_max_chars end)
  then return 'invalid'; end if;

  select r.owner_id into request_owner from public.start_requests r where r.id = request;
  if request_owner = mac.owner_id then return null; end if;
  if request_owner is not null then return 'invalid'; end if;
  if coalesce(mac.last_seen_at <= now() - make_interval(secs => settings.offline_after_seconds), true) then return 'offline'; end if;

  -- One the Mac never answered must not hold up a new one.
  update public.start_requests r set state = 'failed', error = 'no_answer', prompt = null
  where r.owner_id = mac.owner_id and r.state in ('waiting', 'taken')
    and r.created_at <= now() - make_interval(secs => settings.start_request_seconds);
  insert into public.start_requests (id, owner_id, folder, tool, prompt, trust)
  values (request, mac.owner_id, send_start_request.folder, send_start_request.tool, send_start_request.prompt, send_start_request.trust)
  on conflict do nothing;
  -- Looking again, not at the insert, gives two sends of one id at the same moment the same answer.
  if exists (select 1 from public.start_requests r where r.id = request and r.owner_id = mac.owner_id) then return null; end if;
  return 'busy';
end $$;

create function public.my_start_request(request uuid) returns table (state text, error text, task_id uuid)
language sql stable security definer set search_path = '' as $$
  select case when r.state in ('done', 'failed') then r.state when x.late then 'failed' else 'waiting' end,
    case when r.state in ('waiting', 'taken') and x.late then 'no_answer' else r.error end,
    r.task_id
  from public.start_requests r
  cross join public.app_settings s
  cross join lateral (select r.created_at <= now() - make_interval(secs => s.start_request_seconds) as late) x
  where r.id = my_start_request.request and r.owner_id = auth.uid();
$$;

-- Only the connected helper. False when the list is not usable; nothing is stored then.
create function public.publish_folders(names jsonb) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if jsonb_typeof(names) is distinct from 'array' then return false; end if;
  update public.computers c set folders = names
  from public.app_settings s
  where c.helper_id = auth.uid() and char_length(names::text) <= s.request_max_chars
    and not exists (select 1 from jsonb_array_elements(names) n where jsonb_typeof(n) <> 'string');
  return found;
end $$;

-- Hands the waiting request to the helper once. The row lock makes a second call at the same moment find nothing.
create function public.take_start_request() returns table (id uuid, folder text, tool text, prompt text, trust boolean)
language sql security definer set search_path = '' as $$
  with live as (
    select r.id, r.folder, r.tool, r.prompt, r.trust
    from public.start_requests r
    join public.computers c on c.owner_id = r.owner_id
    cross join public.app_settings s
    where c.helper_id = auth.uid() and r.state = 'waiting'
      and r.created_at > now() - make_interval(secs => s.start_request_seconds)
    for update of r
  ), taken as (
    update public.start_requests r set state = 'taken', prompt = null from live where r.id = live.id
    returning r.id
  )
  select live.* from live join taken on taken.id = live.id;
$$;

create function public.finish_start_request(request uuid, task uuid, error text) returns void
language sql security definer set search_path = '' as $$
  update public.start_requests r
  set state = case when finish_start_request.error is null then 'done' else 'failed' end,
    error = left(finish_start_request.error, s.entry_max_chars), task_id = finish_start_request.task
  from public.computers c, public.app_settings s
  where r.id = finish_start_request.request and r.state = 'taken' and r.owner_id = c.owner_id and c.helper_id = auth.uid()
    and (finish_start_request.task is null
      or exists (select 1 from public.tasks t where t.id = finish_start_request.task and t.owner_id = r.owner_id));
$$;

-- As before, and a restart ends open requests and clears the folder list.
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
  update public.computers set folders = null where helper_id = auth.uid();
$$;

revoke execute on function public.send_start_request(uuid, text, text, text, boolean), public.my_start_request(uuid), public.publish_folders(jsonb),
  public.take_start_request(), public.finish_start_request(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.send_start_request(uuid, text, text, text, boolean), public.my_start_request(uuid), public.publish_folders(jsonb),
  public.take_start_request(), public.finish_start_request(uuid, uuid, text) to authenticated;
