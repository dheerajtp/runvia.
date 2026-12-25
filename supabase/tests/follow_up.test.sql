begin;
set local search_path = public, extensions;
create temp table r (n serial, t text);
grant all on r to authenticated, anon;
grant usage on sequence r_n_seq to authenticated, anon;

insert into r (t) select plan(17);
insert into auth.users (id, email, is_anonymous) values
  ('00000000-0000-0000-0000-00000000000a', 'pgtap-owner@example.com', false),
  ('00000000-0000-0000-0000-00000000000b', 'pgtap-stranger@example.com', false),
  ('00000000-0000-0000-0000-00000000000c', null, true);
insert into computers (owner_id, helper_id, name, last_seen_at)
values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c', 'Test Mac', now());
insert into tasks (id, owner_id, title, folder, status)
values ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-00000000000a', 'Fix', 'api', 'working');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
insert into r (t) select is(send_message('00000000-0000-0000-0000-0000000000f1', 'hi'), false, 'a stranger cannot send');
insert into r (t) select is(stop_task('00000000-0000-0000-0000-0000000000f1'), false, 'a stranger cannot stop');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated","is_anonymous":true}';
insert into r (t) select is(send_message('00000000-0000-0000-0000-0000000000f1', 'hi'), false, 'the helper cannot send to itself');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into r (t) select is(send_message('00000000-0000-0000-0000-0000000000f1', E' \n'), false, 'blank is refused');
insert into r (t) select is(send_message('00000000-0000-0000-0000-0000000000f1', repeat('a', 90000)), false, 'too long is refused');
insert into r (t) select is(send_message('00000000-0000-0000-0000-0000000000f1', 'hi') and send_message('00000000-0000-0000-0000-0000000000f1', 'hi'), true, 'owner sends, and may retry');
insert into r (t) select is((select count(*)::int from task_messages), 1, 'a retry adds nothing');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
insert into r (t) select is_empty('select * from task_messages', 'a stranger reads no message');
insert into r (t) select is_empty('select * from next_commands()', 'a stranger gets no commands');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated","is_anonymous":true}';
insert into r (t) select is((select body from next_commands()), 'hi', 'the helper sees it');
insert into r (t) select is((select deliver_message(message_id) from next_commands()), true, 'and delivers it');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into r (t) select is((select kind from my_task_entries('00000000-0000-0000-0000-0000000000f1')), 'you', 'it shows as yours');
insert into r (t) select is(send_message('00000000-0000-0000-0000-0000000000f1', 'more') and stop_task('00000000-0000-0000-0000-0000000000f1'), true, 'owner stops');
insert into r (t) select is_empty('select * from task_messages', 'stop drops waiting messages');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated","is_anonymous":true}';
insert into r (t) select is((select stop from next_commands()), true, 'the helper sees the stop');
select set_task_status('00000000-0000-0000-0000-0000000000f1', 'stopped');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into r (t) select is(send_message('00000000-0000-0000-0000-0000000000f1', 'again'), false, 'a stopped task takes no message');
reset role;
update tasks set status = 'finished' where id = '00000000-0000-0000-0000-0000000000f1';
update computers set last_seen_at = now() - interval '1 day' where owner_id = '00000000-0000-0000-0000-00000000000a';
set local role authenticated;
insert into r (t) select is(send_message('00000000-0000-0000-0000-0000000000f1', 'late'), false, 'nothing is saved for an offline Mac');

insert into r (t) select * from finish();
select t from r order by n;
rollback;
