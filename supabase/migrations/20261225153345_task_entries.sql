-- Feature 5: what a task is saying and doing.
create table public.task_entries (
  id uuid primary key, -- chosen by the helper, so a retry cannot add an entry twice
  seq bigint generated always as identity,
  task_id uuid not null references public.tasks (id) on delete cascade,
  kind text not null check (kind in ('said', 'did')),
  body text not null check (body <> ''),
  created_at timestamptz not null default now()
);
create index on public.task_entries (task_id, seq desc);
alter table public.task_entries enable row level security;
revoke all on public.task_entries from anon, authenticated;
grant select on public.task_entries to authenticated;
create policy "owner reads own task entries" on public.task_entries for select to authenticated
  using (exists (select 1 from public.tasks t where t.id = task_id and t.owner_id = (select auth.uid())));

alter table public.app_settings
  add column task_entries_shown integer not null default 100 check (task_entries_shown > 0),
  add column entry_max_chars integer not null default 4000 check (entry_max_chars > 0);
alter table public.app_settings alter column task_entries_shown drop default, alter column entry_max_chars drop default;

-- Only the connected helper adds entries, and only to its own account's tasks.
create function public.add_task_entry(entry uuid, task uuid, kind text, body text) returns void
language sql security definer set search_path = '' as $$
  insert into public.task_entries (id, task_id, kind, body)
  select add_task_entry.entry, t.id, add_task_entry.kind, left(add_task_entry.body, s.entry_max_chars)
  from public.tasks t
  join public.computers c on c.owner_id = t.owner_id
  cross join public.app_settings s
  where t.id = add_task_entry.task and c.helper_id = auth.uid()
  on conflict (id) do nothing;
$$;

-- The latest entries of one of your tasks, oldest first.
create function public.my_task_entries(task uuid) returns table (id uuid, kind text, body text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select e.id, e.kind, e.body, e.created_at from (
    select x.* from public.task_entries x
    join public.tasks t on t.id = x.task_id
    where t.id = my_task_entries.task and t.owner_id = auth.uid()
    order by x.seq desc
    limit (select s.task_entries_shown from public.app_settings s)
  ) e order by e.seq;
$$;

revoke execute on function public.add_task_entry(uuid, uuid, text, text), public.my_task_entries(uuid) from public, anon;
grant execute on function public.add_task_entry(uuid, uuid, text, text), public.my_task_entries(uuid) to authenticated;
