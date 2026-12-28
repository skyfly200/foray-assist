-- Stands in for what Neon provides, so neon/migrations can be tried on a plain local Postgres.
-- Never run this against a Neon database.
create role anonymous nologin;
create role authenticated nologin;
grant usage on schema public to anonymous;
create schema neon_auth;
create table neon_auth."user" (id uuid primary key, email text not null, "emailVerified" boolean not null default false);
create schema auth;
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to anonymous, authenticated;
