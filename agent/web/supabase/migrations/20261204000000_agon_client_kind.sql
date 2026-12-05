-- Agon: a fifth box, Client / Host (Paulo 2026-12-04). Run in the Supabase SQL Editor (paste, Run). Safe to run twice.
-- Until it is run, a client's request is still kept: the server stores it as a promoter-box row marked data.box = 'client'
-- (lib/db/server.ts insertEnrollment). After it is run, new requests are stored with kind = 'client'.

alter table public.agon_enrollments drop constraint if exists agon_enrollments_kind_check;
alter table public.agon_enrollments
  add constraint agon_enrollments_kind_check check (kind in ('venue', 'investor', 'promoter', 'role', 'client'));

-- Optional: move requests that were kept as marked promoter rows over to the new kind.
update public.agon_enrollments set kind = 'client' where kind = 'promoter' and data ->> 'box' = 'client';
