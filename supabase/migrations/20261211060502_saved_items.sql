-- Saved items (favorites): one row per user per listing, visible only to its owner.
create table public.saved_items (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  item_id uuid not null references public.items(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, item_id)
);
create index saved_items_item_id_idx on public.saved_items(item_id);
alter table public.saved_items enable row level security;
create policy "saved_items_select_own" on public.saved_items for select to authenticated using (user_id = (select auth.uid()));
create policy "saved_items_insert_own" on public.saved_items for insert to authenticated with check (user_id = (select auth.uid()));
create policy "saved_items_delete_own" on public.saved_items for delete to authenticated using (user_id = (select auth.uid()));
grant select, insert, delete on public.saved_items to authenticated;
