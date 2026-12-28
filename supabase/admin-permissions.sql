-- Write access to public.events and public.decks for the admin panel (admin.mtgaartisan.com).
-- Run AFTER create-events-table.sql and create-decks-table.sql, in the Supabase SQL editor.
-- Safe to re-run.
--
-- Security model: public sign-ups MUST stay disabled (Authentication > Sign In / Providers,
-- "Allow new users to sign up" off, anonymous sign-ins off). Every authenticated user is
-- then an admin, because accounts are created manually from the dashboard.
-- Public read access (policy "Anyone can read events") is left untouched.

begin;

-- Length limits; the existing http(s) check on event_url is kept.
alter table public.events
  drop constraint if exists events_name_max_length,
  drop constraint if exists events_event_url_max_length;

alter table public.events
  add constraint events_name_max_length check (length(name) <= 200),
  add constraint events_event_url_max_length check (length(event_url) <= 2048);

grant insert, update, delete on table public.events to authenticated;

drop policy if exists "Authenticated can insert events" on public.events;
create policy "Authenticated can insert events"
on public.events for insert
to authenticated
with check ( true );

drop policy if exists "Authenticated can update events" on public.events;
create policy "Authenticated can update events"
on public.events for update
to authenticated
using ( true )
with check ( true );

drop policy if exists "Authenticated can delete events" on public.events;
create policy "Authenticated can delete events"
on public.events for delete
to authenticated
using ( true );

-- Decks. Length and decklist limits are already enforced by create-decks-table.sql.
grant insert, update, delete on table public.decks to authenticated;

drop policy if exists "Authenticated can insert decks" on public.decks;
create policy "Authenticated can insert decks"
on public.decks for insert
to authenticated
with check ( true );

drop policy if exists "Authenticated can update decks" on public.decks;
create policy "Authenticated can update decks"
on public.decks for update
to authenticated
using ( true )
with check ( true );

drop policy if exists "Authenticated can delete decks" on public.decks;
create policy "Authenticated can delete decks"
on public.decks for delete
to authenticated
using ( true );

commit;

-- Rollback (run manually if needed):
-- begin;
-- drop policy if exists "Authenticated can insert events" on public.events;
-- drop policy if exists "Authenticated can update events" on public.events;
-- drop policy if exists "Authenticated can delete events" on public.events;
-- revoke insert, update, delete on table public.events from authenticated;
-- alter table public.events
--   drop constraint if exists events_name_max_length,
--   drop constraint if exists events_event_url_max_length;
-- drop policy if exists "Authenticated can insert decks" on public.decks;
-- drop policy if exists "Authenticated can update decks" on public.decks;
-- drop policy if exists "Authenticated can delete decks" on public.decks;
-- revoke insert, update, delete on table public.decks from authenticated;
-- commit;
