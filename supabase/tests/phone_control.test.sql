begin;
set local search_path = public, extensions;
create temp table r (n serial, t text);
grant all on r to authenticated, anon;
grant usage on sequence r_n_seq to authenticated, anon;

insert into r (t) select plan(69);
insert into auth.users (id, email, is_anonymous) values
  ('00000000-0000-0000-0000-00000000000a', 'pgtap-owner@example.com', false),
  ('00000000-0000-0000-0000-00000000000b', 'pgtap-stranger@example.com', false),
  ('00000000-0000-0000-0000-00000000000c', null, true),
  ('00000000-0000-0000-0000-00000000000d', null, true),
  ('00000000-0000-0000-0000-00000000000e', 'pgtap-other-owner@example.com', false);
insert into computers (owner_id, helper_id, name, last_seen_at) values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c', 'Test Mac', null),
  ('00000000-0000-0000-0000-00000000000e', '00000000-0000-0000-0000-00000000000d', 'Other Mac', now());
insert into tasks (id, owner_id, title, folder, status) values
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-00000000000a', 'Fix', 'api', 'waiting'),
  ('00000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-00000000000e', 'Theirs', 'api', 'working');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into r (t) select is(send_start_request('00000000-0000-0000-0000-0000000000e1', 'api', 'claude', 'Fix it'), 'offline', 'nothing is sent to an offline Mac');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated","is_anonymous":true}';
select report_in();
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into r (t) select is(send_start_request('00000000-0000-0000-0000-0000000000e1', 'api', 'claude', E' \n'), 'invalid', 'a blank prompt is refused');
insert into r (t) select is(send_start_request('00000000-0000-0000-0000-0000000000e1', 'api', 'claude', repeat('a', 90000)), 'invalid', 'a prompt that is too long is refused');
insert into r (t) select is(send_start_request('00000000-0000-0000-0000-0000000000e1', 'api', 'other', 'Fix it'), 'invalid', 'an unknown tool is refused');
insert into r (t) select is(send_start_request('00000000-0000-0000-0000-0000000000e1', 'api', null, 'Fix it'), 'invalid', 'a prompt without a tool is refused');
insert into r (t) select is(send_start_request('00000000-0000-0000-0000-0000000000e1', 'api', 'claude'), 'invalid', 'a tool without a prompt is refused');
insert into r (t) select is(send_start_request('00000000-0000-0000-0000-0000000000e1', 'api', null, null, true), 'invalid', 'trust without a tool is refused');
insert into r (t) select is(send_start_request('00000000-0000-0000-0000-0000000000e1', ''), 'invalid', 'an empty name is refused');
insert into r (t) select is(send_start_request('00000000-0000-0000-0000-0000000000e1', repeat('a', 101)), 'invalid', 'a name that is too long is refused');
insert into r (t) select is(send_start_request('00000000-0000-0000-0000-0000000000e1', 'api', 'claude', 'Fix it', true), null, 'owner sends');
insert into r (t) select is(send_start_request('00000000-0000-0000-0000-0000000000e1', 'api', 'claude', 'Fix it', true), null, 'and may retry');
insert into r (t) select is(send_start_request('00000000-0000-0000-0000-0000000000e2', 'new'), 'busy', 'one open request at a time');
insert into r (t) select results_eq($q$select * from my_start_request('00000000-0000-0000-0000-0000000000e1')$q$, $q$values ('waiting', null::text, null::uuid)$q$, 'it waits');
insert into r (t) select throws_ok('select * from start_requests', '42501', null, 'the owner cannot read the table directly');
reset role;
insert into r (t) select is((select count(*)::int from start_requests), 1, 'a retry adds nothing');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
insert into r (t) select is(send_start_request('00000000-0000-0000-0000-0000000000e3', 'api'), 'invalid', 'a stranger without a Mac cannot send');
insert into r (t) select is_empty($q$select * from my_start_request('00000000-0000-0000-0000-0000000000e1')$q$, 'a stranger reads no request');
insert into r (t) select is_empty('select * from take_start_request()', 'a stranger takes nothing');
insert into r (t) select is(publish_folders('["x"]'), false, 'a stranger cannot publish');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated","is_anonymous":true}';
insert into r (t) select is_empty('select * from take_start_request()', 'another helper takes nothing');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated","is_anonymous":true}';
insert into r (t) select is(send_start_request('00000000-0000-0000-0000-0000000000e3', 'api'), 'invalid', 'the helper cannot send');
insert into r (t) select is_empty($q$select * from my_start_request('00000000-0000-0000-0000-0000000000e1')$q$, 'the helper cannot read it as the owner');
select finish_start_request('00000000-0000-0000-0000-0000000000e1', null, 'failed');
insert into r (t) select results_eq('select * from take_start_request()', $q$values ('00000000-0000-0000-0000-0000000000e1'::uuid, 'api', 'claude', 'Fix it', true)$q$, 'the helper takes it whole; one not taken cannot be finished');
insert into r (t) select is_empty('select * from take_start_request()', 'only once');
insert into r (t) select throws_ok('select * from start_requests', '42501', null, 'the helper cannot read the table directly');
reset role;
insert into r (t) select results_eq('select state, prompt from start_requests', $q$values ('taken', null::text)$q$, 'the stored prompt is gone');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into r (t) select results_eq($q$select * from my_start_request('00000000-0000-0000-0000-0000000000e1')$q$, $q$values ('waiting', null::text, null::uuid)$q$, 'taken reads as waiting');
insert into r (t) select is_empty('select * from take_start_request()', 'the owner takes nothing');
insert into r (t) select is(publish_folders('["x"]'), false, 'the owner cannot publish');
select finish_start_request('00000000-0000-0000-0000-0000000000e1', null, 'failed');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select finish_start_request('00000000-0000-0000-0000-0000000000e1', null, 'failed');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated","is_anonymous":true}';
select finish_start_request('00000000-0000-0000-0000-0000000000e1', null, 'failed');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated","is_anonymous":true}';
select finish_start_request('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000f2', null);
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into r (t) select results_eq($q$select * from my_start_request('00000000-0000-0000-0000-0000000000e1')$q$, $q$values ('waiting', null::text, null::uuid)$q$, 'only its helper finishes it, and not with the task of another owner');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated","is_anonymous":true}';
select finish_start_request('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000f1', null);
select finish_start_request('00000000-0000-0000-0000-0000000000e1', null, 'failed');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into r (t) select results_eq($q$select * from my_start_request('00000000-0000-0000-0000-0000000000e1')$q$, $q$values ('done', null::text, '00000000-0000-0000-0000-0000000000f1'::uuid)$q$, 'done with its task, and it stays done');
-- The other person has a Mac too.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000e","role":"authenticated"}';
insert into r (t) select is(send_start_request('00000000-0000-0000-0000-0000000000e1', 'api'), 'invalid', 'the id of another owner is refused');
insert into r (t) select is_empty($q$select * from my_start_request('00000000-0000-0000-0000-0000000000e1')$q$, 'another Mac owner reads no request');
insert into r (t) select is(send_start_request('00000000-0000-0000-0000-0000000000e4', 'theirs'), null, 'another owner is not held up');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into r (t) select is(send_start_request('00000000-0000-0000-0000-0000000000e2', 'new'), null, 'a finished request leaves room for the next');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated","is_anonymous":true}';
insert into r (t) select results_eq('select * from take_start_request()', $q$values ('00000000-0000-0000-0000-0000000000e2'::uuid, 'new', null::text, null::text, null::boolean)$q$, 'the helper gets a create request, and only its own');
select finish_start_request('00000000-0000-0000-0000-0000000000e2', null, 'exists');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into r (t) select results_eq($q$select * from my_start_request('00000000-0000-0000-0000-0000000000e2')$q$, $q$values ('failed', 'exists', null::uuid)$q$, 'an error code reads as failed');

insert into r (t) select is(send_start_request('00000000-0000-0000-0000-0000000000e5', 'api', 'codex', 'Late'), null, 'owner sends one the Mac will miss');
reset role;
update start_requests set created_at = now() - interval '1 hour' where id = '00000000-0000-0000-0000-0000000000e5';
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated","is_anonymous":true}';
insert into r (t) select is_empty('select * from take_start_request()', 'an expired request is not taken');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into r (t) select results_eq($q$select * from my_start_request('00000000-0000-0000-0000-0000000000e5')$q$, $q$values ('failed', 'no_answer', null::uuid)$q$, 'it reads as not answered');
insert into r (t) select is(send_start_request('00000000-0000-0000-0000-0000000000e5', 'api', 'codex', 'Late'), null, 'its id sent again counts as sent');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated","is_anonymous":true}';
insert into r (t) select is_empty('select * from take_start_request()', 'but does not start it again');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into r (t) select is(send_start_request('00000000-0000-0000-0000-0000000000e6', 'api', 'codex', 'Next'), null, 'an expired request does not block a new one');
insert into r (t) select is_empty($q$select * from my_start_request('00000000-0000-0000-0000-0000000000e5')$q$, 'and is cleared by it');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated","is_anonymous":true}';
insert into r (t) select is(publish_folders('{"a":1}'), false, 'a list that is no array is refused');
insert into r (t) select is(publish_folders(null), false, 'no list is refused');
insert into r (t) select is(publish_folders('["api", 1]'), false, 'only names are taken');
insert into r (t) select is(publish_folders('[["api"]]'), false, 'also not lists of names');
insert into r (t) select is(publish_folders(jsonb_build_array(repeat('a', 50001))), false, 'a list that is too long is refused');
insert into r (t) select is(publish_folders('["api", "web"]'), true, 'the helper publishes');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into r (t) select results_eq('select folders from computers', $q$values ('["api", "web"]'::jsonb)$q$, 'the owner reads the names');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
insert into r (t) select is_empty($q$select * from computers where name = 'Test Mac'$q$, 'a stranger cannot read the names');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated","is_anonymous":true}';
insert into r (t) select is_empty($q$select * from computers where name = 'Test Mac'$q$, 'another helper cannot read the names');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated","is_anonymous":true}';
select ask_permission('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000f1', 'Run this?', repeat('a', 40000));
select ask_permission('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000f1', 'Run this?', repeat('a', 50001));
insert into r (t) select is(ask_question('00000000-0000-0000-0000-0000000000d3', '00000000-0000-0000-0000-0000000000f1', jsonb_build_array(repeat('a', 40000))), true, 'a long question is taken');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into r (t) select results_eq($q$select whole, char_length(detail) from my_permission_requests('00000000-0000-0000-0000-0000000000f1')$q$, $q$values (true, 40000), (false, 50000)$q$, 'a long request is whole, a longer one is cut');
insert into r (t) select is(char_length((select questions ->> 0 from my_questions('00000000-0000-0000-0000-0000000000f1'))), 40000, 'the long question is stored in full');
insert into r (t) select is(answer_permission('00000000-0000-0000-0000-0000000000d1', 'allow'), true, 'the long request can be approved');
insert into r (t) select is(answer_permission('00000000-0000-0000-0000-0000000000d2', 'allow'), false, 'the cut one cannot');
insert into r (t) select is(answer_permission('00000000-0000-0000-0000-0000000000d2', 'deny'), true, 'only denied');
insert into r (t) select is(answer_question('00000000-0000-0000-0000-0000000000d3', jsonb_build_array(repeat('a', 40000))), true, 'a long answer is taken');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated","is_anonymous":true}';
select stop_leftover_tasks();
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into r (t) select is_empty($q$select * from my_start_request('00000000-0000-0000-0000-0000000000e6')$q$, 'a helper restart clears requests');
insert into r (t) select results_eq('select folders from computers', 'values (null::jsonb)', 'and the names');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000e","role":"authenticated"}';
insert into r (t) select results_eq($q$select * from my_start_request('00000000-0000-0000-0000-0000000000e4')$q$, $q$values ('waiting', null::text, null::uuid)$q$, 'the request of another owner stays');
delete from computers;
reset role;
insert into r (t) select is_empty('select * from start_requests', 'disconnecting clears requests');
set local role anon;
insert into r (t) select throws_ok($q$select send_start_request(null, 'x')$q$, '42501', null, 'signed-out: send_start_request');
insert into r (t) select throws_ok($q$select my_start_request(null)$q$, '42501', null, 'signed-out: my_start_request');
insert into r (t) select throws_ok($q$select publish_folders('[]')$q$, '42501', null, 'signed-out: publish_folders');
insert into r (t) select throws_ok($q$select take_start_request()$q$, '42501', null, 'signed-out: take_start_request');
insert into r (t) select throws_ok($q$select finish_start_request(null, null, null)$q$, '42501', null, 'signed-out: finish_start_request');
reset role;

insert into r (t) select * from finish();
select t from r order by n;
rollback;
