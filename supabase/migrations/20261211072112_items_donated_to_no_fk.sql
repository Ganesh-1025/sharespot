-- A second items->profiles foreign key makes every `owner:profiles(...)` embed ambiguous in PostgREST.
-- donated_to is only ever set by the donation trigger from a real NGO id, so a plain uuid is enough.
alter table public.items drop constraint items_donated_to_fkey;
