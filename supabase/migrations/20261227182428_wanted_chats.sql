-- A chat can now also be about a Wanted request. Exactly one of item, ride and request is set.
-- For requests, "buyer" is the person who opens the chat and "seller" is the person who posted the request.
set local lock_timeout = '5s';

alter table public.conversations
  add column wanted_id uuid references public.wanted_posts(id) on delete cascade,
  drop constraint conversations_one_subject,
  add constraint conversations_one_subject check (num_nonnulls(item_id, ride_id, wanted_id) = 1),
  add constraint conversations_wanted_id_buyer_id_key unique (wanted_id, buyer_id);

-- The seller is always whoever posted the item, ride or request, and nobody can chat with themself.
create or replace function public.conversations_before_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_owner uuid;
begin
  if new.wanted_id is not null then
    select user_id into v_owner from public.wanted_posts where id = new.wanted_id;
    if v_owner is null then raise exception 'Request not found'; end if;
    if v_owner = new.buyer_id then raise exception 'You cannot chat with yourself about your own request'; end if;
  elsif new.ride_id is not null then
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
