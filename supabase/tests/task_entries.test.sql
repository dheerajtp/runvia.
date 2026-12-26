begin;
set local search_path = public, extensions;
create temp table r (n serial, t text);
grant all on r to authenticated, anon;
grant usage on sequence r_n_seq to authenticated, anon;

insert into r (t) select plan(10);
insert into auth.users (id, email, is_anonymous) values
  ('00000000-0000-0000-0000-00000000000a', 'pgtap-owner@example.com', false),
  ('00000000-0000-0000-0000-00000000000b', 'pgtap-stranger@example.com', false),
  ('00000000-0000-0000-0000-00000000000c', null, true),
  ('00000000-0000-0000-0000-00000000000d', null, true);
insert into computers (owner_id, helper_id, name)
values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c', 'Test Mac');
insert into tasks (id, owner_id, title, folder)
values ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-00000000000a', 'Fix', 'api');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated","is_anonymous":true}';
select add_task_entry('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000f1', 'said', repeat('a', 9000));
select add_task_entry('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000f1', 'said', 'again');
select add_task_entry('00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000f1', 'did', 'Edited a.ts');
insert into r (t) select is_empty('select * from task_entries', 'the helper cannot read entries');
insert into r (t) select throws_ok($q$insert into task_entries (id, task_id, kind, body) values (gen_random_uuid(), '00000000-0000-0000-0000-0000000000f1', 'said', 'x')$q$, '42501', null, 'no direct insert');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated","is_anonymous":true}';
select add_task_entry('00000000-0000-0000-0000-0000000000e3', '00000000-0000-0000-0000-0000000000f1', 'said', 'intruder');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select add_task_entry('00000000-0000-0000-0000-0000000000e4', '00000000-0000-0000-0000-0000000000f1', 'said', 'intruder');
insert into r (t) select is_empty($q$select * from my_task_entries('00000000-0000-0000-0000-0000000000f1')$q$, 'a stranger sees no entries');
insert into r (t) select is_empty('select * from task_entries', 'a stranger reads no rows');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into r (t) select results_eq($q$select kind from my_task_entries('00000000-0000-0000-0000-0000000000f1')$q$, array['said', 'did'], 'owner reads entries in order, no intruders, no repeat');
insert into r (t) select is((select max(length(body)) from task_entries), 4000, 'long messages are cut');
select add_task_entry('00000000-0000-0000-0000-0000000000e5', '00000000-0000-0000-0000-0000000000f1', 'said', 'from the app');
insert into r (t) select is((select count(*) from task_entries), 2::bigint, 'the app cannot add entries');

reset role;
update app_settings set task_entries_shown = 1;
set local role authenticated;
insert into r (t) select results_eq($q$select kind from my_task_entries('00000000-0000-0000-0000-0000000000f1')$q$, array['did'], 'only the latest are shown');
set local role anon;
insert into r (t) select throws_ok($q$select my_task_entries('00000000-0000-0000-0000-0000000000f1')$q$, '42501', null, 'signed-out calls are refused');
set local role authenticated;
delete from computers;
reset role;
insert into r (t) select is_empty($q$select * from task_entries where task_id = '00000000-0000-0000-0000-0000000000f1'$q$, 'disconnecting removes the entries');

insert into r (t) select * from finish();
select t from r order by n;
rollback;
