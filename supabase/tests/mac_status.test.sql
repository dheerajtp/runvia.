begin;
set local search_path = public, extensions;
create temp table r (n serial, t text);
grant all on r to authenticated;
grant usage on sequence r_n_seq to authenticated;

insert into r (t) select plan(9);
insert into auth.users (id, email, is_anonymous) values
  ('00000000-0000-0000-0000-00000000000a', 'pgtap-owner@example.com', false),
  ('00000000-0000-0000-0000-00000000000b', 'pgtap-stranger@example.com', false),
  ('00000000-0000-0000-0000-00000000000c', null, true);
insert into computers (owner_id, helper_id, name)
values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c', 'Test Mac');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into r (t) select results_eq('select online from my_computer()', array[false], 'offline before the helper reports');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated","is_anonymous":true}';
insert into r (t) select is(report_in(), 30, 'helper reports in');
delete from computers;
insert into r (t) select isnt_empty('select * from computers', 'the helper cannot delete');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
insert into r (t) select is(report_in(), null, 'a stranger cannot report in');
insert into r (t) select is_empty('select * from my_computer()', 'a stranger sees no computer');
delete from computers;

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into r (t) select results_eq('select online from my_computer()', array[true], 'online after reporting, stranger could not delete');
reset role;
update computers set last_seen_at = now() - interval '91 seconds' where name = 'Test Mac';
set local role authenticated;
insert into r (t) select results_eq('select online from my_computer()', array[false], 'offline after 90 silent seconds');
delete from computers where name = 'Test Mac';
insert into r (t) select is_empty('select * from my_computer()', 'the owner disconnects');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated","is_anonymous":true}';
insert into r (t) select is(report_in(), null, 'the helper learns it was disconnected');

insert into r (t) select * from finish();
select t from r order by n;
rollback;
