-- A bundle is now ONE listing that contains several small things
-- (e.g. 2 pens, 2 pencils, 1 eraser), rented like any item.
-- Replaces the separate bundles tables from the previous migration (they held no rows).

alter table public.wanted_offers drop constraint if exists wanted_offers_check;
alter table public.wanted_offers drop constraint if exists wanted_offers_wanted_id_bundle_id_key;
drop index if exists public.wanted_offers_bundle_idx;
alter table public.wanted_offers drop column bundle_id;
alter table public.wanted_offers alter column item_id set not null;

alter table public.rentals drop constraint rentals_one_target;
drop index if exists public.rentals_bundle_idx;
alter table public.rentals drop column bundle_id;
alter table public.rentals alter column item_id set not null;

drop function if exists public.bundle_booked_ranges(uuid);
drop table public.bundle_items;
drop table public.bundles;

-- Contents of a bundle listing: [{"name": "Pen", "qty": 2}, ...]. Null for a single item.
alter table public.items add column bundle_contents jsonb
  check (bundle_contents is null or (jsonb_typeof(bundle_contents) = 'array' and jsonb_array_length(bundle_contents) between 2 and 30));

create or replace function public.rentals_before_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_owner uuid; v_price numeric; v_avail boolean; v_free boolean; v_ngo boolean;
begin
  select owner_id, price_per_day, available, free_for_ngo into v_owner, v_price, v_avail, v_free
  from public.items where id = new.item_id;
  if v_owner is null then raise exception 'Item not found'; end if;
  if not v_avail then raise exception 'Item is not available'; end if;
  if v_owner = new.renter_id then raise exception 'You cannot rent your own item'; end if;
  if new.start_date < current_date then raise exception 'Start date is in the past'; end if;

  select ngo_verified into v_ngo from public.profiles where id = new.renter_id;
  new.owner_id := v_owner;
  new.ngo_free := coalesce(v_free, false) and coalesce(v_ngo, false);
  new.total_price := case when new.ngo_free then 0
                          else (new.end_date - new.start_date + 1) * v_price end;
  new.status := 'requested';
  return new;
end $$;

-- Item-vs-item overlaps are enforced by the no_overlapping_bookings constraint again.
create or replace function public.rentals_before_update()
returns trigger language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if new.item_id <> old.item_id or new.renter_id <> old.renter_id or new.owner_id <> old.owner_id
     or new.start_date <> old.start_date or new.end_date <> old.end_date
     or new.total_price <> old.total_price or new.ngo_free <> old.ngo_free then
    raise exception 'Only status can be changed';
  end if;
  if new.status = old.status then return new; end if;
  if uid = old.owner_id and (
       (old.status = 'requested' and new.status in ('approved', 'rejected')) or
       (old.status = 'approved'  and new.status in ('active', 'cancelled')) or
       (old.status = 'active'    and new.status = 'returned')) then
    return new;
  end if;
  if uid = old.renter_id and old.status in ('requested', 'approved') and new.status = 'cancelled' then
    return new;
  end if;
  raise exception 'Invalid status change from % to %', old.status, new.status;
end $$;

drop function if exists public.rental_item_ids(uuid, uuid);

create or replace function public.item_booked_ranges(p_item_id uuid)
returns table(start_date date, end_date date) language sql stable security definer set search_path = '' as $$
  select r.start_date, r.end_date from public.rentals r
  where r.item_id = p_item_id and r.status in ('approved', 'active') and r.end_date >= current_date
  order by r.start_date;
$$;

create or replace function public.reviews_before_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  select * into r from public.rentals where id = new.rental_id;
  if r is null then raise exception 'Rental not found'; end if;
  if r.renter_id <> new.reviewer_id then raise exception 'Only the renter can review'; end if;
  if r.status <> 'returned' then raise exception 'You can review only after returning the item'; end if;
  new.item_id := r.item_id;
  return new;
end $$;

create or replace function public.wanted_offers_before_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
declare p record; v_owner uuid;
begin
  select * into p from public.wanted_posts where id = new.wanted_id;
  if p is null then raise exception 'Request not found'; end if;
  if p.status <> 'open' then raise exception 'This request is no longer open'; end if;
  if p.user_id = new.owner_id then raise exception 'You cannot offer on your own request'; end if;
  select owner_id into v_owner from public.items where id = new.item_id;
  if v_owner is distinct from new.owner_id then raise exception 'You can only offer your own listings'; end if;
  return new;
end $$;
revoke execute on function public.wanted_offers_before_insert() from public, anon, authenticated;
