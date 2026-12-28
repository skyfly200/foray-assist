-- Supabase grants new public tables to its API roles automatically; Neon does not.
-- Row-level security still decides which rows a signed-in user can touch, and the
-- later files revoke what must stay server-only. The signed-out role gets nothing.
grant usage on schema public to authenticated;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant usage, select on sequences to authenticated;
