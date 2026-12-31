-- A chat can now be about a ride as well as an item. Exactly one of the two is set.
-- For rides, "buyer" is the person who opens the chat and "seller" is the person who posted the ride.
set local lock_timeout = '5s';

alter table public.conversations
  alter column item_id drop not null,
  add column ride_id uuid references public.ride_posts(id) on delete cascade,
  add constraint conversations_one_subject check (num_nonnulls(item_id, ride_id) = 1),
  add constraint conversations_ride_id_buyer_id_key unique (ride_id, buyer_id);

-- The seller is always the owner of the item or the poster of the ride, and nobody can chat with themself.
create or replace function public.conversations_before_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_owner uuid;
begin
  if new.ride_id is not null then
    select user_id into v_owner from public.ride_posts where id = new.ride_id;
    if v_owner is null then raise exception 'Ride not found'; end if;
    if v_owner = new.buyer_id then raise exception 'You cannot chat with yourself about your own ride'; end if;
  else
    select owner_id into v_owner from public.items where id = new.item_id;
    if v_owner is null then raise exception 'Item not found'; end if;
    if v_owner = new.buyer_id then raise exception 'You cannot chat with yourself about your own item'; end if;
  end if;
  new.seller_id := v_owner;
  new.created_at := now();
  new.last_message_at := now();
  return new;
end $$;
