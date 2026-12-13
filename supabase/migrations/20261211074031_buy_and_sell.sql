-- Listings can be for rent or for sale. A sale listing has a one-time price and a condition.
-- Buyers send an offer; the seller accepts one and the item is marked sold.

alter table public.items
  add column listing_type text not null default 'rent' check (listing_type in ('rent', 'sale')),
  add column sale_price numeric(10,2) check (sale_price >= 0),
  add column condition text check (condition in ('new', 'like_new', 'good', 'fair')),
  add column sold_to uuid,           -- plain uuid: a second items->profiles key would make owner embeds ambiguous
  add column sold_at timestamptz,
  add constraint sale_fields check (
    (listing_type = 'rent' and sale_price is null)
    or (listing_type = 'sale' and sale_price is not null and price_per_day = 0 and deposit = 0 and not donate_to_ngo)
  );
create index items_listing_type_idx on public.items (listing_type, created_at desc);

-- Sale listings cannot be rented.
create or replace function public.rentals_before_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_owner uuid; v_price numeric; v_avail boolean; v_donate boolean; v_type text;
begin
  select owner_id, price_per_day, available, donate_to_ngo, listing_type into v_owner, v_price, v_avail, v_donate, v_type
  from public.items where id = new.item_id;
  if v_owner is null then raise exception 'Item not found'; end if;
  if v_type = 'sale' then raise exception 'This item is for sale, not for rent'; end if;
  if v_donate then raise exception 'This item is a donation for NGOs and cannot be rented'; end if;
  if not v_avail then raise exception 'Item is not available'; end if;
  if v_owner = new.renter_id then raise exception 'You cannot rent your own item'; end if;
  if new.start_date < current_date then raise exception 'Start date is in the past'; end if;
  new.owner_id := v_owner;
  new.total_price := (new.end_date - new.start_date + 1) * v_price;
  new.status := 'requested';
  return new;
end $$;

-- Owners cannot mark an item sold by hand, or relist a sold item; only an accepted offer does that.
create or replace function public.items_sale_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if current_setting('rentease.sale_write', true) = 'on' then return new; end if;
  if tg_op = 'INSERT' then
    new.sold_to := null; new.sold_at := null;
  elsif new.sold_to is distinct from old.sold_to or new.sold_at is distinct from old.sold_at then
    raise exception 'Sale status changes through purchase offers';
  elsif old.sold_to is not null and (new.listing_type is distinct from old.listing_type or new.available) then
    raise exception 'This item was already sold';
  end if;
  return new;
end $$;

create trigger items_sale_guard before insert or update on public.items
  for each row execute function public.items_sale_guard();

create table public.purchase_requests (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items(id) on delete cascade,
  buyer_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  offer_price numeric(10,2) not null check (offer_price >= 0),
  message text check (char_length(message) <= 1000),
  phone text not null check (phone ~ '^[0-9+ -]{7,20}$'),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  unique (item_id, buyer_id)
);
create index purchase_requests_buyer_idx on public.purchase_requests (buyer_id);
create unique index purchase_one_accepted on public.purchase_requests (item_id) where status = 'accepted';

create or replace function public.purchase_requests_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
declare it record;
begin
  select * into it from public.items where id = new.item_id;
  if it is null then raise exception 'Item not found'; end if;
  if tg_op = 'INSERT' then
    if it.listing_type <> 'sale' then raise exception 'This item is not for sale'; end if;
    if it.sold_to is not null or not it.available then raise exception 'This item is no longer available'; end if;
    if it.owner_id = new.buyer_id then raise exception 'You cannot buy your own item'; end if;
    new.status := 'pending';
    return new;
  end if;
  if (select auth.uid()) is distinct from it.owner_id then raise exception 'Only the seller can accept or decline'; end if;
  if (new.item_id, new.buyer_id, new.offer_price, new.message, new.phone, new.created_at)
     is distinct from (old.item_id, old.buyer_id, old.offer_price, old.message, old.phone, old.created_at) then
    raise exception 'Only the status can change';
  end if;
  return new;
end $$;

create trigger purchase_requests_guard before insert or update on public.purchase_requests
  for each row execute function public.purchase_requests_guard();

-- Accepting marks the item sold and declines the rest; undoing re-lists it.
create or replace function public.purchase_requests_after_update()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = old.status then return null; end if;
  perform set_config('rentease.sale_write', 'on', true);
  if new.status = 'accepted' then
    update public.items set sold_to = new.buyer_id, sold_at = now(), available = false where id = new.item_id;
    update public.purchase_requests set status = 'declined'
      where item_id = new.item_id and id <> new.id and status = 'pending';
  elsif old.status = 'accepted' then
    update public.items set sold_to = null, sold_at = null, available = true where id = new.item_id;
  end if;
  perform set_config('rentease.sale_write', 'off', true);
  return null;
end $$;

create trigger purchase_requests_after_update after update on public.purchase_requests
  for each row execute function public.purchase_requests_after_update();

alter table public.purchase_requests enable row level security;

create policy "parties read purchase requests" on public.purchase_requests for select to authenticated
  using ((select auth.uid()) = buyer_id
         or exists (select 1 from public.items i where i.id = item_id and i.owner_id = (select auth.uid())));
create policy "buyer makes offer" on public.purchase_requests for insert to authenticated
  with check ((select auth.uid()) = buyer_id);
create policy "seller decides" on public.purchase_requests for update to authenticated
  using (exists (select 1 from public.items i where i.id = item_id and i.owner_id = (select auth.uid())));
create policy "buyer withdraws pending" on public.purchase_requests for delete to authenticated
  using ((select auth.uid()) = buyer_id and status = 'pending');

grant select, insert, update, delete on public.purchase_requests to authenticated;

-- Public offer counts, without exposing who offered what.
create or replace function public.purchase_offer_counts(p_ids uuid[])
returns table(item_id uuid, offer_count integer) language sql stable security definer set search_path = '' as $$
  select r.item_id, count(*)::integer from public.purchase_requests r
  where r.item_id = any(p_ids) and r.status = 'pending' group by r.item_id;
$$;

revoke execute on function public.items_sale_guard() from public, anon, authenticated;
revoke execute on function public.purchase_requests_guard() from public, anon, authenticated;
revoke execute on function public.purchase_requests_after_update() from public, anon, authenticated;
