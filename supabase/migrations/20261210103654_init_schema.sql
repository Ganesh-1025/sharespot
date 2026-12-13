create extension if not exists btree_gist with schema extensions;

-- PROFILES
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  city text,
  avatar_url text,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)));
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- CATEGORIES
create table public.categories (
  id serial primary key,
  name text not null unique,
  slug text not null unique,
  icon text
);

insert into public.categories (name, slug, icon) values
 ('Books','books','📚'),('Electronics','electronics','💻'),('Cameras','cameras','📷'),
 ('Tools','tools','🔧'),('Furniture','furniture','🪑'),('Sports','sports','⚽'),
 ('Vehicles','vehicles','🚲'),('Party & Events','party-events','🎉'),
 ('Clothing','clothing','👗'),('Music','music','🎸'),('Camping','camping','⛺'),('Other','other','📦');

-- ITEMS
create table public.items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  category_id int not null references public.categories(id),
  title text not null check (char_length(title) between 3 and 120),
  description text,
  price_per_day numeric(10,2) not null check (price_per_day >= 0),
  deposit numeric(10,2) not null default 0 check (deposit >= 0),
  images text[] not null default '{}',
  city text,
  lat double precision,
  lng double precision,
  available boolean not null default true,
  created_at timestamptz not null default now()
);
create index items_owner_idx on public.items(owner_id);
create index items_category_idx on public.items(category_id);
create index items_created_idx on public.items(created_at desc);

-- RENTALS
create table public.rentals (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items(id) on delete cascade,
  renter_id uuid not null references public.profiles(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  start_date date not null,
  end_date date not null,
  total_price numeric(10,2) not null default 0,
  status text not null default 'requested'
    check (status in ('requested','approved','rejected','active','returned','cancelled')),
  note text,
  created_at timestamptz not null default now(),
  check (end_date >= start_date),
  constraint no_overlapping_bookings exclude using gist (
    item_id with =, daterange(start_date, end_date, '[]') with &&
  ) where (status in ('approved','active'))
);
create index rentals_item_idx on public.rentals(item_id);
create index rentals_renter_idx on public.rentals(renter_id);
create index rentals_owner_idx on public.rentals(owner_id);

-- set owner + price on insert, validate
create or replace function public.rentals_before_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_owner uuid; v_price numeric; v_avail boolean;
begin
  select owner_id, price_per_day, available into v_owner, v_price, v_avail
  from public.items where id = new.item_id;
  if v_owner is null then raise exception 'Item not found'; end if;
  if not v_avail then raise exception 'Item is not available'; end if;
  if v_owner = new.renter_id then raise exception 'You cannot rent your own item'; end if;
  if new.start_date < current_date then raise exception 'Start date is in the past'; end if;
  new.owner_id := v_owner;
  new.total_price := (new.end_date - new.start_date + 1) * v_price;
  new.status := 'requested';
  return new;
end $$;
create trigger rentals_before_insert before insert on public.rentals
for each row execute function public.rentals_before_insert();

-- guard status transitions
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
       (old.status = 'requested' and new.status in ('approved','rejected')) or
       (old.status = 'approved'  and new.status in ('active','cancelled')) or
       (old.status = 'active'    and new.status = 'returned')) then
    return new;
  end if;
  if uid = old.renter_id and old.status in ('requested','approved') and new.status = 'cancelled' then
    return new;
  end if;
  raise exception 'Invalid status change from % to %', old.status, new.status;
end $$;
create trigger rentals_before_update before update on public.rentals
for each row execute function public.rentals_before_update();

-- REVIEWS
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  rental_id uuid not null unique references public.rentals(id) on delete cascade,
  item_id uuid not null references public.items(id) on delete cascade,
  reviewer_id uuid not null references public.profiles(id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now()
);
create index reviews_item_idx on public.reviews(item_id);
create index reviews_reviewer_idx on public.reviews(reviewer_id);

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
create trigger reviews_before_insert before insert on public.reviews
for each row execute function public.reviews_before_insert();

-- MESSAGES (chat per rental)
create table public.messages (
  id bigint generated always as identity primary key,
  rental_id uuid not null references public.rentals(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index messages_rental_idx on public.messages(rental_id, created_at);
create index messages_sender_idx on public.messages(sender_id);

-- item rating view
create view public.item_ratings with (security_invoker = true) as
  select item_id, round(avg(rating)::numeric, 1) as avg_rating, count(*)::int as review_count
  from public.reviews group by item_id;

-- RLS
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.items enable row level security;
alter table public.rentals enable row level security;
alter table public.reviews enable row level security;
alter table public.messages enable row level security;

create policy "profiles readable" on public.profiles for select using (true);
create policy "update own profile" on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "categories readable" on public.categories for select using (true);

create policy "items readable" on public.items for select using (true);
create policy "insert own items" on public.items for insert to authenticated
  with check ((select auth.uid()) = owner_id);
create policy "update own items" on public.items for update to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "delete own items" on public.items for delete to authenticated
  using ((select auth.uid()) = owner_id);

create policy "parties read rentals" on public.rentals for select to authenticated
  using ((select auth.uid()) in (renter_id, owner_id));
create policy "renter creates rental" on public.rentals for insert to authenticated
  with check ((select auth.uid()) = renter_id);
create policy "parties update rentals" on public.rentals for update to authenticated
  using ((select auth.uid()) in (renter_id, owner_id));

create policy "reviews readable" on public.reviews for select using (true);
create policy "renter writes review" on public.reviews for insert to authenticated
  with check ((select auth.uid()) = reviewer_id);

create policy "parties read messages" on public.messages for select to authenticated
  using (exists (select 1 from public.rentals r where r.id = rental_id
                 and (select auth.uid()) in (r.renter_id, r.owner_id)));
create policy "parties send messages" on public.messages for insert to authenticated
  with check ((select auth.uid()) = sender_id and exists (
    select 1 from public.rentals r where r.id = rental_id
    and (select auth.uid()) in (r.renter_id, r.owner_id)));

-- realtime for chat
alter publication supabase_realtime add table public.messages;

-- STORAGE
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('item-images', 'item-images', true, 5242880, array['image/jpeg','image/png','image/webp','image/gif']);

create policy "upload own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'item-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "delete own images" on storage.objects for delete to authenticated
  using (bucket_id = 'item-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- trigger functions should not be callable via API
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.rentals_before_insert() from public, anon, authenticated;
revoke execute on function public.rentals_before_update() from public, anon, authenticated;
revoke execute on function public.reviews_before_insert() from public, anon, authenticated;
