begin;
set local search_path = public, extensions;
create temp table r (n serial, t text);
grant all on r to authenticated, anon;
grant usage on sequence r_n_seq to authenticated, anon;

insert into r (t) select plan(11);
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
insert into r (t) select is(ask_question('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000f1', '[{"question":"Which?"}]'), true, 'the helper asks');
insert into r (t) select is(ask_question('00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000f1', jsonb_build_array(repeat('a', 90000))), false, 'too long is not stored');
insert into r (t) select is(answer_question('00000000-0000-0000-0000-0000000000e1', '[{"picked":[0],"other":""}]'), false, 'the helper cannot answer itself');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
insert into r (t) select is_empty($q$select * from my_questions('00000000-0000-0000-0000-0000000000f1')$q$, 'a stranger sees no question');
insert into r (t) select is(answer_question('00000000-0000-0000-0000-0000000000e1', '[{"picked":[0],"other":""}]'), false, 'a stranger cannot answer');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into r (t) select is_empty($q$select * from my_permission_requests('00000000-0000-0000-0000-0000000000f1')$q$, 'a question is not a permission card');
insert into r (t) select is(answer_permission('00000000-0000-0000-0000-0000000000e1', 'deny'), false, 'approve and deny leave questions alone');
insert into r (t) select is(answer_question('00000000-0000-0000-0000-0000000000e1', '[]'), false, 'one reply for each question');
insert into r (t) select is(answer_question('00000000-0000-0000-0000-0000000000e1', '[{"picked":[0],"other":""}]'), true, 'owner answers');
insert into r (t) select is(answer_question('00000000-0000-0000-0000-0000000000e1', '[{"picked":[0],"other":""}]'), false, 'only once');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated","is_anonymous":true}';
insert into r (t) select is(take_question_answer('00000000-0000-0000-0000-0000000000e1'), '[{"picked":[0],"other":""}]'::jsonb, 'the helper collects it');

insert into r (t) select * from finish();
select t from r order by n;
rollback;
