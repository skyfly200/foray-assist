-- Checks the access rules on a local database built from local-stub.sql and neon/migrations.
\set ON_ERROR_STOP on
insert into neon_auth."user" values
  ('00000000-0000-0000-0000-00000000000a', 'ana@example.com', true),
  ('00000000-0000-0000-0000-00000000000b', 'ben@example.com', true),
  ('00000000-0000-0000-0000-00000000000c', 'cy@example.com', false);
set role authenticated;

set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into public.forays (id, name, started_at, updated_at) values ('10000000-0000-0000-0000-000000000001', 'Ana foray', now(), now());
do $$ begin
  assert (select count(*) from public.forays) = 1, 'owner should see the foray';
  assert (select count(*) from public.claim_id_sets('20000000-0000-0000-0000-000000000001', 1)) > 0, 'verified user should get IDs';
end $$;
do $$ begin assert (select count(*) from public.id_sets) > 0, 'owner should see their own ID sets'; end $$;
create temporary table code as select join_code from public.share_foray('10000000-0000-0000-0000-000000000001', 'Ana foray', now(), 'Ana', null);

set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
do $$ begin
  assert (select count(*) from public.forays) = 0, 'a stranger must not see the foray';
  update public.forays set name = 'taken';
  assert not found, 'a stranger must not change the foray';
end $$;
select count(*) as joined from public.join_foray((select join_code from code), 'Ben');
do $$ begin
  assert (select count(*) from public.id_sets) = 0, 'a user must not see another user''s ID sets';
  assert (select count(*) from public.integration_tokens) = 0, 'saved tokens stay server-only';
  begin insert into public.id_sets (network, set_no, device_id, user_id)
          values ('AA', 0, gen_random_uuid(), auth.uid());
    raise exception 'the browser wrote an ID set';
  exception when insufficient_privilege then null; end;
end $$;

set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
do $$ begin
  begin perform public.claim_id_sets('20000000-0000-0000-0000-000000000003', 1); raise exception 'unverified email got IDs';
  exception when others then
    if sqlerrm = 'unverified email got IDs' then raise; end if;
  end;
end $$;

reset role;
set role anonymous;
do $$ begin
  begin perform 1 from public.forays; raise exception 'signed-out role can read forays';
  exception when insufficient_privilege then null; end;
end $$;
\echo OK
