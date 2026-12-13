-- Direct chat between a buyer (or would-be renter) and the person who listed an item.
-- One conversation per (item, buyer). Works for rent, sale and donation listings, before any booking exists.

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items(id) on delete cascade,
  buyer_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  seller_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  unique (item_id, buyer_id)
);
create index conversations_buyer_idx on public.conversations (buyer_id, last_message_at desc);
create index conversations_seller_idx on public.conversations (seller_id, last_message_at desc);

-- The seller is always the item owner, and nobody can open a chat with themself.
create or replace function public.conversations_before_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_owner uuid;
begin
  select owner_id into v_owner from public.items where id = new.item_id;
  if v_owner is null then raise exception 'Item not found'; end if;
  if v_owner = new.buyer_id then raise exception 'You cannot chat with yourself about your own item'; end if;
  new.seller_id := v_owner;
  new.created_at := now();
  new.last_message_at := now();
  return new;
end $$;

create trigger conversations_before_insert before insert on public.conversations
  for each row execute function public.conversations_before_insert();

create table public.chat_messages (
  id bigint generated always as identity primary key,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index chat_messages_conversation_idx on public.chat_messages (conversation_id, id);

-- Keep the inbox ordered by latest activity.
create or replace function public.chat_messages_after_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.conversations set last_message_at = new.created_at where id = new.conversation_id;
  return null;
end $$;

create trigger chat_messages_after_insert after insert on public.chat_messages
  for each row execute function public.chat_messages_after_insert();

alter table public.conversations enable row level security;
alter table public.chat_messages enable row level security;

create policy "parties read conversations" on public.conversations for select to authenticated
  using ((select auth.uid()) in (buyer_id, seller_id));
create policy "buyer starts conversation" on public.conversations for insert to authenticated
  with check ((select auth.uid()) = buyer_id);

create policy "parties read chat messages" on public.chat_messages for select to authenticated
  using (exists (select 1 from public.conversations c
                 where c.id = conversation_id and (select auth.uid()) in (c.buyer_id, c.seller_id)));
create policy "parties send chat messages" on public.chat_messages for insert to authenticated
  with check ((select auth.uid()) = sender_id
              and exists (select 1 from public.conversations c
                          where c.id = conversation_id and (select auth.uid()) in (c.buyer_id, c.seller_id)));

grant select, insert on public.conversations to authenticated;
grant select, insert on public.chat_messages to authenticated;

revoke execute on function public.conversations_before_insert() from public, anon, authenticated;
revoke execute on function public.chat_messages_after_insert() from public, anon, authenticated;

alter publication supabase_realtime add table public.chat_messages;
