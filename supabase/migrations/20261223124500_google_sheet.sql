-- Keeps the owner's Google Sheet in step with enquiries and bookings.
-- new: not in the sheet yet. changed: its status changed in the panel. synced: up to date. skip: never sent (our own test entries).
alter table public.enquiries add column sheet_state text not null default 'new' check (sheet_state in ('new', 'changed', 'synced', 'skip'));
alter table public.bookings add column sheet_state text not null default 'new' check (sheet_state in ('new', 'changed', 'synced', 'skip'));
update public.enquiries set sheet_state = 'skip' where name = 'Live check (Claude)';
update public.bookings set sheet_state = 'skip' where name = 'Live check (Claude)';
