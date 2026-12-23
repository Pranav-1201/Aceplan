-- Copies the older Supabase behaviour, where every new table in "public" is opened to all three
-- API roles at once. Applied by replay.sh only when AUTO_GRANTS=1, so CI covers both kinds of
-- project: with it (older) and without it (newer). The checks must pass either way.
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
