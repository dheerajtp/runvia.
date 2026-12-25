-- Feature 4: tasks started on the Mac, and their status.
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.computers (owner_id) on delete cascade, -- disconnecting removes them
  title text not null check (char_length(title) between 1 and 100),
  folder text not null check (char_length(folder) between 1 and 100),
  status text not null default 'working' check (status in ('working', 'waiting', 'finished', 'stopped')),
  updated_at timestamptz not null default now()
);
create index on public.tasks (owner_id, updated_at desc);
alter table public.tasks enable row level security;
revoke all on public.tasks from anon, authenticated;
grant select on public.tasks to authenticated;
create policy "owner reads own tasks" on public.tasks for select to authenticated
  using ((select auth.uid()) = owner_id);

alter table public.app_settings
  add column finished_tasks_shown integer not null default 20 check (finished_tasks_shown > 0);
alter table public.app_settings alter column finished_tasks_shown drop default;

-- Only the connected helper writes tasks, and only for the account it is connected to.
create function public.start_task(title text, folder text) returns uuid
language sql security definer set search_path = '' as $$
  insert into public.tasks (owner_id, title, folder)
  select c.owner_id, left(start_task.title, 100), left(start_task.folder, 100)
  from public.computers c where c.helper_id = auth.uid()
  returning id;
$$;

create function public.set_task_status(task uuid, new_status text) returns void
language sql security definer set search_path = '' as $$
  update public.tasks t set status = new_status, updated_at = now()
  from public.computers c
  where t.id = task and t.owner_id = c.owner_id and c.helper_id = auth.uid();
$$;

-- A helper that has just started, or is closing, has no running tasks.
create function public.stop_leftover_tasks() returns void
language sql security definer set search_path = '' as $$
  update public.tasks t set status = 'stopped', updated_at = now()
  from public.computers c
  where t.owner_id = c.owner_id and c.helper_id = auth.uid() and t.status in ('working', 'waiting');
$$;

-- Every unfinished task, and the latest finished or stopped ones.
create function public.my_tasks() returns table (id uuid, title text, folder text, status text, updated_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select t.id, t.title, t.folder, t.status, t.updated_at from (
    select *, row_number() over (partition by status in ('finished', 'stopped') order by updated_at desc) as n
    from public.tasks where owner_id = auth.uid()
  ) t cross join public.app_settings s
  where t.status in ('working', 'waiting') or t.n <= s.finished_tasks_shown
  order by t.updated_at desc;
$$;

revoke execute on function public.start_task(text, text), public.set_task_status(uuid, text), public.stop_leftover_tasks(), public.my_tasks() from public, anon;
grant execute on function public.start_task(text, text), public.set_task_status(uuid, text), public.stop_leftover_tasks(), public.my_tasks() to authenticated;
