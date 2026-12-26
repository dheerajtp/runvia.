begin;
set local search_path = public, extensions;
create temp table r (n serial, t text);
grant all on r to authenticated, anon;
grant usage on sequence r_n_seq to authenticated, anon;

insert into r (t) select plan(34);
insert into auth.users (id, email, is_anonymous) values
  ('00000000-0000-0000-0000-00000000000a', 'pgtap-owner@example.com', false),
  ('00000000-0000-0000-0000-00000000000b', 'pgtap-stranger@example.com', false),
  ('00000000-0000-0000-0000-00000000000c', null, true),
  ('00000000-0000-0000-0000-00000000000d', null, true);
insert into auth.sessions (id, user_id) values
  ('00000000-0000-0000-0000-0000000005a1', '00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-0000000005a2', '00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-0000000005a3', '00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-0000000005b1', '00000000-0000-0000-0000-00000000000b');
insert into computers (owner_id, helper_id, name) values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c', 'Test Mac'),
  ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000d', 'Other Mac');

set local role authenticated;

-- owner
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","session_id":"00000000-0000-0000-0000-0000000005a1"}';
insert into r (t) select ok(save_phone('ExponentPushToken[pgtap-one]'), 'owner saves a phone');
insert into r (t) select ok(save_phone('ExponentPushToken[pgtap-one]'), 'and may save it again');
reset role;
insert into r (t) select results_eq('select token, owner_id, session_id from phones where token like ''%pgtap%''', $$values ('ExponentPushToken[pgtap-one]', '00000000-0000-0000-0000-00000000000a'::uuid, '00000000-0000-0000-0000-0000000005a1'::uuid)$$, 'the same phone twice is one row');
set local role authenticated;
insert into r (t) select ok(save_phone('ExpoPushToken[pgtap_two]'), 'the phone has a new address');
reset role;
insert into r (t) select results_eq('select token, owner_id, session_id from phones where token like ''%pgtap%''', $$values ('ExpoPushToken[pgtap_two]', '00000000-0000-0000-0000-00000000000a'::uuid, '00000000-0000-0000-0000-0000000005a1'::uuid)$$, 'the new address replaces the old one');
set local role authenticated;

-- refused, and nothing changes
insert into r (t) select ok(not save_phone(null), 'no address is refused');
insert into r (t) select ok(not save_phone(''), 'an empty address is refused');
insert into r (t) select ok(not save_phone('pgtap-one'), 'an address of the wrong shape is refused');
insert into r (t) select ok(not save_phone('ExponentPushToken[]'), 'an address with nothing inside is refused');
insert into r (t) select ok(not save_phone(E'ExponentPushToken[pgtap-one]\n'), 'an address with a line after it is refused');
insert into r (t) select ok(not save_phone('ExponentPushToken[' || repeat('a', 182) || ']'), 'an address that is too long is refused');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into r (t) select ok(not save_phone('ExponentPushToken[pgtap-one]'), 'a token without a session is refused');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","session_id":"00000000-0000-0000-0000-0000000005a9"}';
insert into r (t) select ok(not save_phone('ExponentPushToken[pgtap-one]'), 'an ended session is refused');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","session_id":"00000000-0000-0000-0000-0000000005b1"}';
insert into r (t) select ok(not save_phone('ExponentPushToken[pgtap-one]'), 'the session of another person is refused');
reset role;
insert into r (t) select results_eq('select token, owner_id, session_id from phones where token like ''%pgtap%''', $$values ('ExpoPushToken[pgtap_two]', '00000000-0000-0000-0000-00000000000a'::uuid, '00000000-0000-0000-0000-0000000005a1'::uuid)$$, 'nothing refused was stored or removed');
set local role authenticated;

-- who gets the address
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated","is_anonymous":true}';
insert into r (t) select results_eq('select phones_to_alert()', array['ExpoPushToken[pgtap_two]'], 'the helper gets the phone of its owner');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated","is_anonymous":true}';
insert into r (t) select is_empty('select phones_to_alert()', 'the helper of another person gets none');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated","session_id":"00000000-0000-0000-0000-0000000005b1"}';
insert into r (t) select is_empty('select phones_to_alert()', 'a stranger gets none');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","session_id":"00000000-0000-0000-0000-0000000005a1"}';
insert into r (t) select is_empty('select phones_to_alert()', 'the app of the owner gets none');

-- nobody reaches the table directly
insert into r (t) select throws_ok($$ select * from phones $$, '42501', null, 'a signed-in person cannot read rows');
insert into r (t) select throws_ok($$ insert into phones values ('ExponentPushToken[pgtap-one]', auth.uid(), auth.uid()) $$, '42501', null, 'a signed-in person cannot add rows');
insert into r (t) select throws_ok($$ update phones set owner_id = auth.uid() $$, '42501', null, 'a signed-in person cannot change rows');
insert into r (t) select throws_ok($$ delete from phones $$, '42501', null, 'a signed-in person cannot remove rows');
set local role anon;
insert into r (t) select throws_ok($$ select * from phones $$, '42501', null, 'someone not signed in cannot read the table');
insert into r (t) select throws_ok($$ select save_phone('ExponentPushToken[pgtap-one]') $$, '42501', null, 'someone not signed in cannot save a phone');
insert into r (t) select throws_ok($$ select phones_to_alert() $$, '42501', null, 'someone not signed in cannot ask for phones');

-- sign-out
reset role;
delete from auth.sessions where id = '00000000-0000-0000-0000-0000000005a1';
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated","is_anonymous":true}';
insert into r (t) select is_empty('select phones_to_alert()', 'a signed-out phone gets no alerts');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","session_id":"00000000-0000-0000-0000-0000000005a2"}';
insert into r (t) select ok(save_phone('ExponentPushToken[pgtap-one]'), 'owner signs in again and saves');
reset role;
insert into r (t) select results_eq('select token, owner_id, session_id from phones where token like ''%pgtap%''', $$values ('ExponentPushToken[pgtap-one]', '00000000-0000-0000-0000-00000000000a'::uuid, '00000000-0000-0000-0000-0000000005a2'::uuid)$$, 'the signed-out row is removed');

-- a second phone, then another account on the first one
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","session_id":"00000000-0000-0000-0000-0000000005a3"}';
insert into r (t) select ok(save_phone('ExpoPushToken[pgtap_two]'), 'owner saves a second phone');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated","is_anonymous":true}';
insert into r (t) select set_eq('select phones_to_alert()', array['ExpoPushToken[pgtap_two]', 'ExponentPushToken[pgtap-one]'], 'the helper gets both');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated","session_id":"00000000-0000-0000-0000-0000000005b1"}';
insert into r (t) select ok(save_phone('ExponentPushToken[pgtap-one]'), 'another account signs in on the first phone');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated","is_anonymous":true}';
insert into r (t) select results_eq('select phones_to_alert()', array['ExpoPushToken[pgtap_two]'], 'the first owner no longer gets alerts there');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated","is_anonymous":true}';
insert into r (t) select results_eq('select phones_to_alert()', array['ExponentPushToken[pgtap-one]'], 'the new account does');

insert into r (t) select * from finish();
select t from r order by n;
rollback;
