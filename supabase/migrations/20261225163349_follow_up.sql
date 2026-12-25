-- Feature 8: send a task another message, or stop it.
alter table public.tasks
  add column can_follow_up boolean not null default false, -- true while the helper that started it runs
  add column stop_requested boolean not null default false;
alter table public.tasks alter column can_follow_up set default true;

-- A message waits here until the Mac hands it to Claude.
create table public.task_messages (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks (id) on delete cascade,
  body text not null check (body <> ''),
  created_at timestamptz not null default now()
);
create index on public.task_messages (task_id, created_at);
alter table public.task_messages enable row level security;
revoke all on public.task_messages from anon, authenticated;
grant select on public.task_messages to authenticated;
create policy "owner reads own waiting messages" on public.task_messages for select to authenticated
  using (exists (select 1 from public.tasks t where t.id = task_id and t.owner_id = (select auth.uid())));

alter table public.task_entries
  drop constraint task_entries_kind_check,
  add constraint task_entries_kind_check check (kind in ('said', 'did', 'you'));

-- Only the owner, while the Mac is online. The same text already waiting counts as sent, so a retry adds nothing.
create function public.send_message(task uuid, body text) returns boolean
language sql security definer set search_path = '' as $$
  with open as (
    select t.id from public.tasks t
    join public.computers c on c.owner_id = t.owner_id
    cross join public.app_settings s
    where t.id = send_message.task and t.owner_id = auth.uid() and t.can_follow_up and t.status <> 'stopped' and not t.stop_requested
      and c.last_seen_at > now() - make_interval(secs => s.offline_after_seconds)
      and btrim(send_message.body, E' \t\r\n') <> '' and char_length(send_message.body) <= s.entry_max_chars
  ), added as (
    insert into public.task_messages (task_id, body)
    select o.id, send_message.body from open o
    where not exists (select 1 from public.task_messages m where m.task_id = o.id and m.body = send_message.body)
  )
  select exists (select 1 from open);
$$;

-- Only the owner, while the Mac is online. Waiting messages are dropped with it.
create function public.stop_task(task uuid) returns boolean
language sql security definer set search_path = '' as $$
  with done as (
    update public.tasks t set stop_requested = true
    from public.computers c, public.app_settings s
    where t.id = stop_task.task and t.owner_id = auth.uid() and c.owner_id = t.owner_id and t.status in ('working', 'waiting')
      and c.last_seen_at > now() - make_interval(secs => s.offline_after_seconds)
    returning t.id
  ), dropped as (
    delete from public.task_messages m using done where m.task_id = done.id
  )
  select exists (select 1 from done);
$$;

-- What the helper has to do now: stops, and the oldest waiting message of each task.
create function public.next_commands() returns table (task_id uuid, stop boolean, message_id uuid, body text)
language sql stable security definer set search_path = '' as $$
  select t.id, t.stop_requested, m.id, m.body
  from public.tasks t
  join public.computers c on c.owner_id = t.owner_id
  left join lateral (
    select x.id, x.body from public.task_messages x where x.task_id = t.id order by x.created_at, x.id limit 1
  ) m on true
  where c.helper_id = auth.uid() and (t.stop_requested or m.id is not null);
$$;

-- Moves a message into the task's activity. True if it is there, also on a retry.
create function public.deliver_message(message uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  with taken as (
    delete from public.task_messages m
    using public.tasks t, public.computers c
    where m.id = deliver_message.message and t.id = m.task_id and t.owner_id = c.owner_id and c.helper_id = auth.uid()
    returning m.id, m.task_id, m.body
  )
  insert into public.task_entries (id, task_id, kind, body)
  select taken.id, taken.task_id, 'you', taken.body from taken;
  return exists (
    select 1 from public.task_entries e
    join public.tasks t on t.id = e.task_id
    join public.computers c on c.owner_id = t.owner_id
    where e.id = deliver_message.message and c.helper_id = auth.uid()
  );
end $$;

-- A task that has ended keeps no requests and no pending stop; a stopped one keeps no messages.
create or replace function public.drop_permission_requests() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.permission_requests where task_id = new.id;
  if new.status = 'stopped' then delete from public.task_messages where task_id = new.id; end if;
  update public.tasks set stop_requested = false where id = new.id and stop_requested;
  return null;
end;
$$;

-- A helper that has just started, or is closing, can neither run nor continue earlier tasks.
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
$$;

revoke execute on function public.send_message(uuid, text), public.stop_task(uuid), public.next_commands(), public.deliver_message(uuid) from public, anon, authenticated;
grant execute on function public.send_message(uuid, text), public.stop_task(uuid), public.next_commands(), public.deliver_message(uuid) to authenticated;
