-- Feature 9: which AI tool runs a task.
alter table public.tasks add column tool text not null default 'claude' check (tool in ('claude', 'codex'));

drop function public.start_task(text, text);
-- The default keeps a helper that is already running working.
create function public.start_task(title text, folder text, tool text default 'claude') returns uuid
language sql security definer set search_path = '' as $$
  insert into public.tasks (owner_id, title, folder, tool)
  select c.owner_id, left(start_task.title, 100), left(start_task.folder, 100), start_task.tool
  from public.computers c where c.helper_id = auth.uid()
  returning id;
$$;

drop function public.my_tasks();
create function public.my_tasks() returns table (id uuid, title text, folder text, status text, updated_at timestamptz, tool text)
language sql stable security definer set search_path = '' as $$
  select t.id, t.title, t.folder, t.status, t.updated_at, t.tool from (
    select *, row_number() over (partition by status in ('finished', 'stopped') order by updated_at desc) as n
    from public.tasks where owner_id = auth.uid()
  ) t cross join public.app_settings s
  where t.status in ('working', 'waiting') or t.n <= s.finished_tasks_shown
  order by t.updated_at desc;
$$;

revoke execute on function public.start_task(text, text, text), public.my_tasks() from public, anon, authenticated;
grant execute on function public.start_task(text, text, text), public.my_tasks() to authenticated;
