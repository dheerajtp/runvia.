begin;
set local search_path = public, extensions;
create temp table r (n serial, t text);
grant all on r to authenticated;
grant usage on sequence r_n_seq to authenticated;

insert into r (t) select plan(12);
insert into auth.users (id, email, is_anonymous) values
  ('00000000-0000-0000-0000-00000000000a', 'pgtap-owner@example.com', false),
  ('00000000-0000-0000-0000-00000000000b', 'pgtap-stranger@example.com', false),
  ('00000000-0000-0000-0000-00000000000c', null, true),
  ('00000000-0000-0000-0000-00000000000d', null, true);
insert into computers (owner_id, helper_id, name)
values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c', 'Test Mac');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated","is_anonymous":true}';
insert into r (t) select isnt(start_task('Fix the tests', 'api'), null, 'connected helper starts a task');
insert into r (t) select is_empty('select * from tasks', 'the helper cannot read tasks');
insert into r (t) select throws_ok($q$select start_task('x', 'x', 'gemini')$q$, '23514', null, 'an unknown tool is refused');
insert into r (t) select throws_ok($q$insert into tasks (owner_id, title, folder) values ('00000000-0000-0000-0000-00000000000a', 'x', 'x')$q$, '42501', null, 'no direct insert');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated","is_anonymous":true}';
insert into r (t) select is(start_task('x', 'x'), null, 'an unconnected helper starts nothing');
select stop_leftover_tasks();

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
insert into r (t) select is_empty('select * from my_tasks()', 'a stranger sees no tasks');
insert into r (t) select is_empty('select * from tasks', 'a stranger reads no rows');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into r (t) select results_eq('select status from my_tasks()', array['working'], 'owner sees it, untouched by the other helper');
insert into r (t) select results_eq('select tool from my_tasks()', array['claude'], 'a task with no tool named is Claude''s');
select set_task_status((select id from my_tasks()), 'finished');
insert into r (t) select results_eq('select status from my_tasks()', array['working'], 'the app cannot change a status');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated","is_anonymous":true}';
select stop_leftover_tasks();
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into r (t) select results_eq('select status from my_tasks()', array['stopped'], 'the helper stops leftovers');

delete from computers;
insert into r (t) select is_empty('select * from tasks', 'disconnecting removes the tasks');

insert into r (t) select * from finish();
select t from r order by n;
rollback;
