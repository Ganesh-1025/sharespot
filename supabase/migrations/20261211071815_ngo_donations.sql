-- NGO mode changes from "free rent for NGOs" to "donate this item to an NGO".
-- A donation listing is given away for good: no rent, no deposit, no return.
-- Verified NGOs request it, the owner accepts one, and the item is marked donated.

alter table public.items rename column free_for_ngo to donate_to_ngo;
alter table public.items
  -- Plain uuid, no foreign key: a second items->profiles key would make `owner:profiles(...)` embeds ambiguous.
  add column donated_to uuid,
  add column donated_at timestamptz,
  add constraint donation_is_free check (not donate_to_ngo or (price_per_day = 0 and deposit = 0));
create index items_donate_idx on public.items (donate_to_ngo) where donate_to_ngo;

-- Rentals no longer carry an NGO discount; donation listings cannot be rented.
alter table public.rentals drop column ngo_free;

create or replace function public.rentals_before_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_owner uuid; v_price numeric; v_avail boolean; v_donate boolean;
begin
  select owner_id, price_per_day, available, donate_to_ngo into v_owner, v_price, v_avail, v_donate
  from public.items where id = new.item_id;
  if v_owner is null then raise exception 'Item not found'; end if;
  if v_donate then raise exception 'This item is a donation for NGOs and cannot be rented'; end if;
  if not v_avail then raise exception 'Item is not available'; end if;
  if v_owner = new.renter_id then raise exception 'You cannot rent your own item'; end if;
  if new.start_date < current_date then raise exception 'Start date is in the past'; end if;

  new.owner_id := v_owner;
  new.total_price := (new.end_date - new.start_date + 1) * v_price;
  new.status := 'requested';
  return new;
end $$;

create or replace function public.rentals_before_update()
returns trigger language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if new.item_id <> old.item_id or new.renter_id <> old.renter_id or new.owner_id <> old.owner_id
     or new.start_date <> old.start_date or new.end_date <> old.end_date
     or new.total_price <> old.total_price then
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

-- Owners cannot fake a donation record; only an accepted request sets it.
create or replace function public.items_donation_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if current_setting('rentease.donation_write', true) = 'on' then return new; end if;
  if tg_op = 'INSERT' then
    new.donated_to := null; new.donated_at := null;
  elsif new.donated_to is distinct from old.donated_to or new.donated_at is distinct from old.donated_at then
    raise exception 'Donation status changes through donation requests';
  elsif old.donated_to is not null and (new.donate_to_ngo is distinct from old.donate_to_ngo or new.available) then
    raise exception 'This item was already donated';
  end if;
  return new;
end $$;

create trigger items_donation_guard before insert or update on public.items
  for each row execute function public.items_donation_guard();

create table public.donation_requests (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items(id) on delete cascade,
  ngo_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  message text check (char_length(message) <= 1000),
  phone text not null check (phone ~ '^[0-9+ -]{7,20}$'),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  unique (item_id, ngo_id)
);
create index donation_requests_ngo_idx on public.donation_requests (ngo_id);
create unique index donation_one_accepted on public.donation_requests (item_id) where status = 'accepted';

create or replace function public.donation_requests_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
declare it record; v_verified boolean;
begin
  select * into it from public.items where id = new.item_id;
  if it is null then raise exception 'Item not found'; end if;
  if tg_op = 'INSERT' then
    if not it.donate_to_ngo then raise exception 'This item is not offered as a donation'; end if;
    if it.donated_to is not null or not it.available then raise exception 'This item is no longer available'; end if;
    if it.owner_id = new.ngo_id then raise exception 'You cannot request your own item'; end if;
    select ngo_verified into v_verified from public.profiles where id = new.ngo_id;
    if not coalesce(v_verified, false) then raise exception 'Only verified NGOs can request donations'; end if;
    new.status := 'pending';
    return new;
  end if;

  if (select auth.uid()) is distinct from it.owner_id then raise exception 'Only the owner can accept or decline'; end if;
  if (new.item_id, new.ngo_id, new.message, new.phone, new.created_at)
     is distinct from (old.item_id, old.ngo_id, old.message, old.phone, old.created_at) then
    raise exception 'Only the status can change';
  end if;
  return new;
end $$;

create trigger donation_requests_guard before insert or update on public.donation_requests
  for each row execute function public.donation_requests_guard();

-- Accepting marks the item donated and declines the rest; undoing an acceptance re-lists it.
create or replace function public.donation_requests_after_update()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = old.status then return null; end if;
  perform set_config('rentease.donation_write', 'on', true);
  if new.status = 'accepted' then
    update public.items set donated_to = new.ngo_id, donated_at = now(), available = false where id = new.item_id;
    update public.donation_requests set status = 'declined'
      where item_id = new.item_id and id <> new.id and status = 'pending';
  elsif old.status = 'accepted' then
    update public.items set donated_to = null, donated_at = null, available = true where id = new.item_id;
  end if;
  perform set_config('rentease.donation_write', 'off', true);
  return null;
end $$;

create trigger donation_requests_after_update after update on public.donation_requests
  for each row execute function public.donation_requests_after_update();

alter table public.donation_requests enable row level security;

create policy "parties read donation requests" on public.donation_requests for select to authenticated
  using ((select auth.uid()) = ngo_id
         or exists (select 1 from public.items i where i.id = item_id and i.owner_id = (select auth.uid())));
create policy "ngo requests" on public.donation_requests for insert to authenticated
  with check ((select auth.uid()) = ngo_id);
create policy "owner decides" on public.donation_requests for update to authenticated
  using (exists (select 1 from public.items i where i.id = item_id and i.owner_id = (select auth.uid())));
create policy "ngo withdraws pending" on public.donation_requests for delete to authenticated
  using ((select auth.uid()) = ngo_id and status = 'pending');

grant select, insert, update, delete on public.donation_requests to authenticated;

revoke execute on function public.items_donation_guard() from public, anon, authenticated;
revoke execute on function public.donation_requests_guard() from public, anon, authenticated;
revoke execute on function public.donation_requests_after_update() from public, anon, authenticated;
