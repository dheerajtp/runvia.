-- Feature 6: approve or refuse what a task asks to do. A request lasts only while it is open.
create table public.permission_requests (
  id uuid primary key, -- chosen by the helper, so a retry cannot add it twice
  task_id uuid not null references public.tasks (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  detail text not null check (detail <> ''),
  whole boolean not null, -- false when detail was cut; then it can only be refused
  answer text check (answer in ('allow', 'deny')),
  answered_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.permission_requests (task_id);
alter table public.permission_requests enable row level security;
revoke all on public.permission_requests from anon, authenticated;
grant select on public.permission_requests to authenticated;
create policy "owner reads own permission requests" on public.permission_requests for select to authenticated
  using (exists (select 1 from public.tasks t where t.id = task_id and t.owner_id = (select auth.uid())));

-- An answer the Mac has not collected in this time no longer counts.
alter table public.app_settings
  add column permission_answer_seconds integer not null default 60 check (permission_answer_seconds > 0);
alter table public.app_settings alter column permission_answer_seconds drop default;

create function public.ask_permission(request uuid, task uuid, title text, detail text) returns void
language sql security definer set search_path = '' as $$
  insert into public.permission_requests (id, task_id, title, detail, whole)
  select ask_permission.request, t.id, left(ask_permission.title, 200),
    left(ask_permission.detail, s.entry_max_chars), char_length(ask_permission.detail) <= s.entry_max_chars
  from public.tasks t
  join public.computers c on c.owner_id = t.owner_id
  cross join public.app_settings s
  where t.id = ask_permission.task and c.helper_id = auth.uid()
  on conflict (id) do nothing;
$$;

-- The open requests of one of your waiting tasks, oldest first.
create function public.my_permission_requests(task uuid) returns table (id uuid, title text, detail text, whole boolean, answered boolean)
language sql stable security definer set search_path = '' as $$
  select p.id, p.title, p.detail, p.whole,
    coalesce(p.answered_at > now() - make_interval(secs => s.permission_answer_seconds), false)
  from public.permission_requests p
  join public.tasks t on t.id = p.task_id
  cross join public.app_settings s
  where t.id = my_permission_requests.task and t.owner_id = auth.uid() and t.status = 'waiting'
  order by p.created_at, p.id;
$$;

-- Only the owner answers, once, while the task waits. True when the answer was taken.
create function public.answer_permission(request uuid, answer text) returns boolean
language sql security definer set search_path = '' as $$
  with done as (
    update public.permission_requests p set answer = answer_permission.answer, answered_at = now()
    from public.tasks t, public.app_settings s
    where p.id = answer_permission.request and t.id = p.task_id and t.owner_id = auth.uid() and t.status = 'waiting'
      and (p.answered_at is null or p.answered_at <= now() - make_interval(secs => s.permission_answer_seconds))
      and (answer_permission.answer = 'deny' or (answer_permission.answer = 'allow' and p.whole))
    returning 1
  )
  select exists (select 1 from done);
$$;

create function public.take_permission_answer(request uuid) returns text
language sql stable security definer set search_path = '' as $$
  select p.answer from public.permission_requests p
  join public.tasks t on t.id = p.task_id
  join public.computers c on c.owner_id = t.owner_id
  cross join public.app_settings s
  where p.id = take_permission_answer.request and c.helper_id = auth.uid()
    and p.answered_at > now() - make_interval(secs => s.permission_answer_seconds);
$$;

create function public.close_permission_request(request uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.permission_requests p
  using public.tasks t, public.computers c
  where p.id = close_permission_request.request and t.id = p.task_id and t.owner_id = c.owner_id and c.helper_id = auth.uid();
$$;

-- A task that has ended keeps no requests, however it ended.
create function public.drop_permission_requests() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.permission_requests where task_id = new.id;
  return null;
end;
$$;
create trigger drop_permission_requests after update of status on public.tasks
  for each row when (new.status in ('finished', 'stopped')) execute function public.drop_permission_requests();

revoke execute on function public.ask_permission(uuid, uuid, text, text), public.my_permission_requests(uuid), public.answer_permission(uuid, text),
  public.take_permission_answer(uuid), public.close_permission_request(uuid), public.drop_permission_requests() from public, anon, authenticated;
grant execute on function public.ask_permission(uuid, uuid, text, text), public.my_permission_requests(uuid), public.answer_permission(uuid, text),
  public.take_permission_answer(uuid), public.close_permission_request(uuid) to authenticated;
