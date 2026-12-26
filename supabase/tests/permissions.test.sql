begin;
set local search_path = public, extensions;
create temp table r (n serial, t text);
grant all on r to authenticated, anon;
grant usage on sequence r_n_seq to authenticated, anon;

insert into r (t) select plan(14);
insert into auth.users (id, email, is_anonymous) values
  ('00000000-0000-0000-0000-00000000000a', 'pgtap-owner@example.com', false),
  ('00000000-0000-0000-0000-00000000000b', 'pgtap-stranger@example.com', false),
  ('00000000-0000-0000-0000-00000000000c', null, true),
  ('00000000-0000-0000-0000-00000000000d', null, true);
insert into computers (owner_id, helper_id, name)
values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c', 'Test Mac');
insert into tasks (id, owner_id, title, folder, status)
values ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-00000000000a', 'Fix', 'api', 'waiting');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated","is_anonymous":true}';
select ask_permission('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000f1', 'Run this?', 'npm test');
select ask_permission('00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000f1', 'Run this?', repeat('a', 90000));
insert into r (t) select is(answer_permission('00000000-0000-0000-0000-0000000000e1', 'allow'), false, 'the helper cannot approve its own request');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated","is_anonymous":true}';
select ask_permission('00000000-0000-0000-0000-0000000000e3', '00000000-0000-0000-0000-0000000000f1', 'Run this?', 'intruder');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
insert into r (t) select is_empty($q$select * from my_permission_requests('00000000-0000-0000-0000-0000000000f1')$q$, 'a stranger sees no requests');
insert into r (t) select is_empty('select * from permission_requests', 'a stranger reads no rows');
insert into r (t) select is(answer_permission('00000000-0000-0000-0000-0000000000e1', 'allow'), false, 'a stranger cannot approve');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into r (t) select results_eq($q$select whole, answered from my_permission_requests('00000000-0000-0000-0000-0000000000f1')$q$, $q$values (true, false), (false, false)$q$, 'owner sees both, no intruder');
insert into r (t) select is(answer_permission('00000000-0000-0000-0000-0000000000e2', 'allow'), false, 'a cut request cannot be approved');
insert into r (t) select is(answer_permission('00000000-0000-0000-0000-0000000000e1', 'allow'), true, 'owner approves');
insert into r (t) select is(answer_permission('00000000-0000-0000-0000-0000000000e1', 'deny'), false, 'only once');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated","is_anonymous":true}';
insert into r (t) select is(take_permission_answer('00000000-0000-0000-0000-0000000000e1'), 'allow', 'the helper collects it');

reset role;
update permission_requests set answered_at = now() - interval '1 hour' where id = '00000000-0000-0000-0000-0000000000e1';
set local role authenticated;
insert into r (t) select is(take_permission_answer('00000000-0000-0000-0000-0000000000e1'), null, 'a late answer is dropped');

set local role anon;
insert into r (t) select throws_ok($q$select answer_permission('00000000-0000-0000-0000-0000000000e1', 'allow')$q$, '42501', null, 'signed-out calls are refused');
set local role authenticated;
select close_permission_request('00000000-0000-0000-0000-0000000000e1');
reset role;
insert into r (t) select is((select count(*) from permission_requests where id = '00000000-0000-0000-0000-0000000000e1'), 0::bigint, 'closing removes it');

insert into r (t) select is((select count(*) from permission_requests), 1::bigint, 'the other stays open');
update tasks set status = 'stopped';
insert into r (t) select is_empty('select * from permission_requests', 'an ended task keeps none');

insert into r (t) select * from finish();
select t from r order by n;
rollback;
