begin;
set local search_path = public, extensions;
create temp table r (n serial, t text);
grant all on r to authenticated;
grant usage on sequence r_n_seq to authenticated;
create temp table c (code text);
grant all on c to authenticated;

insert into r (t) select plan(12);
insert into auth.users (id, email, is_anonymous) values
  ('00000000-0000-0000-0000-00000000000a', 'pgtap-owner@example.com', false),
  ('00000000-0000-0000-0000-00000000000b', 'pgtap-stranger@example.com', false),
  ('00000000-0000-0000-0000-00000000000c', null, true);

set local role authenticated;

-- owner
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","is_anonymous":false}';
insert into c select code from create_pairing_code();
insert into r (t) select matches((select code from c), '^[A-HJ-NP-Z2-9]{8}$', 'owner gets an 8-character code');
insert into r (t) select throws_ok('select * from pairing_codes', '42501', null, 'codes cannot be read');
insert into r (t) select throws_ok($$ select claim_pairing_code('x', 'y') $$, '42501', null, 'a signed-in person cannot claim');
insert into r (t) select throws_ok($$ insert into computers values (auth.uid(), auth.uid(), 'x') $$, '42501', null, 'nobody writes computers directly');

-- helper
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated","is_anonymous":true}';
insert into r (t) select throws_ok('select * from create_pairing_code()', '42501', null, 'anonymous cannot make a code');
insert into r (t) select is_empty('select * from computers', 'anonymous sees nothing before claiming');
insert into r (t) select is(check_pairing_code((select lower(code) from c)), 'pgtap-owner@example.com', 'helper sees whose code it is');
insert into r (t) select ok(claim_pairing_code((select code from c), 'Test Mac'), 'helper claims the code');
insert into r (t) select ok(not claim_pairing_code((select code from c), 'Test Mac'), 'a used code is refused');

-- stranger
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated","is_anonymous":false}';
insert into r (t) select is_empty('select * from computers', 'a stranger sees no computer');

-- owner again
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated","is_anonymous":false}';
insert into r (t) select results_eq('select name from computers', array['Test Mac'], 'owner sees the Mac');
delete from c;
insert into c select code from create_pairing_code();
reset role;
update pairing_codes set expires_at = now() - interval '1 second' where owner_id = '00000000-0000-0000-0000-00000000000a';
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated","is_anonymous":true}';
insert into r (t) select ok(not claim_pairing_code((select code from c), 'Test Mac'), 'an expired code is refused');

insert into r (t) select * from finish();
select t from r order by n;
rollback;
