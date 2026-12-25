-- Feature 7: answer what a task asks. A question is a request that carries choices and takes a reply.
alter table public.permission_requests
  add column questions jsonb,
  add column replies jsonb,
  drop constraint permission_requests_answer_check,
  add constraint permission_requests_answer_check check (answer in ('allow', 'deny', 'reply'));

-- False when too long to show in full; nothing is stored then.
create function public.ask_question(request uuid, task uuid, questions jsonb) returns boolean
language sql security definer set search_path = '' as $$
  with fits as (
    select char_length(ask_question.questions::text) <= s.entry_max_chars as ok from public.app_settings s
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

create function public.my_questions(task uuid) returns table (id uuid, questions jsonb, answered boolean)
language sql stable security definer set search_path = '' as $$
  select p.id, p.questions,
    coalesce(p.answered_at > now() - make_interval(secs => s.permission_answer_seconds), false)
  from public.permission_requests p
  join public.tasks t on t.id = p.task_id
  cross join public.app_settings s
  where t.id = my_questions.task and t.owner_id = auth.uid() and t.status = 'waiting' and p.questions is not null
  order by p.created_at, p.id;
$$;

-- Only the owner answers, once, while the task waits, with one reply for each question.
create function public.answer_question(request uuid, replies jsonb) returns boolean
language sql security definer set search_path = '' as $$
  with done as (
    update public.permission_requests p set answer = 'reply', replies = answer_question.replies, answered_at = now()
    from public.tasks t, public.app_settings s
    where p.id = answer_question.request and t.id = p.task_id and t.owner_id = auth.uid() and t.status = 'waiting'
      and (p.answered_at is null or p.answered_at <= now() - make_interval(secs => s.permission_answer_seconds))
      and case when p.questions is not null and jsonb_typeof(answer_question.replies) = 'array'
        then jsonb_array_length(answer_question.replies) = jsonb_array_length(p.questions)
          and char_length(answer_question.replies::text) <= s.entry_max_chars
        else false end
    returning 1
  )
  select exists (select 1 from done);
$$;

create function public.take_question_answer(request uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select p.replies from public.permission_requests p
  join public.tasks t on t.id = p.task_id
  join public.computers c on c.owner_id = t.owner_id
  cross join public.app_settings s
  where p.id = take_question_answer.request and c.helper_id = auth.uid()
    and p.answered_at > now() - make_interval(secs => s.permission_answer_seconds);
$$;

-- The approve and deny functions leave questions alone.
create or replace function public.my_permission_requests(task uuid) returns table (id uuid, title text, detail text, whole boolean, answered boolean)
language sql stable security definer set search_path = '' as $$
  select p.id, p.title, p.detail, p.whole,
    coalesce(p.answered_at > now() - make_interval(secs => s.permission_answer_seconds), false)
  from public.permission_requests p
  join public.tasks t on t.id = p.task_id
  cross join public.app_settings s
  where t.id = my_permission_requests.task and t.owner_id = auth.uid() and t.status = 'waiting' and p.questions is null
  order by p.created_at, p.id;
$$;

create or replace function public.answer_permission(request uuid, answer text) returns boolean
language sql security definer set search_path = '' as $$
  with done as (
    update public.permission_requests p set answer = answer_permission.answer, answered_at = now()
    from public.tasks t, public.app_settings s
    where p.id = answer_permission.request and t.id = p.task_id and t.owner_id = auth.uid() and t.status = 'waiting' and p.questions is null
      and (p.answered_at is null or p.answered_at <= now() - make_interval(secs => s.permission_answer_seconds))
      and (answer_permission.answer = 'deny' or (answer_permission.answer = 'allow' and p.whole))
    returning 1
  )
  select exists (select 1 from done);
$$;

revoke execute on function public.ask_question(uuid, uuid, jsonb), public.my_questions(uuid), public.answer_question(uuid, jsonb),
  public.take_question_answer(uuid) from public, anon, authenticated;
grant execute on function public.ask_question(uuid, uuid, jsonb), public.my_questions(uuid), public.answer_question(uuid, jsonb),
  public.take_question_answer(uuid) to authenticated;
