-- RentEase: people ratings, bundles, NGO free mode, Wanted posts.

-------------------------------------------------------------------------------
-- 1. NGO accounts
-------------------------------------------------------------------------------
alter table public.profiles
  add column is_ngo boolean not null default false,
  add column ngo_name text check (char_length(ngo_name) <= 120),
  add column ngo_reg_no text check (char_length(ngo_reg_no) <= 60),
  add column ngo_verified boolean not null default false;

-- Users may apply as an NGO, but only an admin (service role / SQL editor)
-- can set ngo_verified. Editing NGO details after verification re-opens review.
create or replace function public.profiles_before_update()
returns trigger language plpgsql set search_path = '' as $$
declare is_admin boolean := coalesce(auth.role(), '') = 'service_role'
                            or current_user in ('postgres', 'supabase_admin');
begin
  if new.ngo_verified is distinct from old.ngo_verified and not is_admin then
    raise exception 'NGO verification is done by RentEase admins';
  end if;
  if old.ngo_verified and not is_admin and
     (new.ngo_name is distinct from old.ngo_name or new.ngo_reg_no is distinct from old.ngo_reg_no) then
    new.ngo_verified := false;
  end if;
  if not new.is_ngo then new.ngo_verified := false; end if;
  return new;
end $$;

create trigger profiles_before_update before update on public.profiles
  for each row execute function public.profiles_before_update();

alter table public.items add column free_for_ngo boolean not null default false;

-------------------------------------------------------------------------------
-- 2. Bundles: several items from one owner, one price per day
-------------------------------------------------------------------------------
create table public.bundles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 3 and 120),
  description text check (char_length(description) <= 2000),
  price_per_day numeric(10,2) not null check (price_per_day >= 0),
  deposit numeric(10,2) not null default 0 check (deposit >= 0),
  available boolean not null default true,
  free_for_ngo boolean not null default false,
  created_at timestamptz not null default now()
);
create index bundles_owner_idx on public.bundles (owner_id);
create index bundles_created_idx on public.bundles (created_at desc);

create table public.bundle_items (
  bundle_id uuid not null references public.bundles(id) on delete cascade,
  item_id uuid not null references public.items(id) on delete cascade,
  primary key (bundle_id, item_id)
);
create index bundle_items_item_idx on public.bundle_items (item_id);

alter table public.bundles enable row level security;
alter table public.bundle_items enable row level security;

create policy "bundles readable" on public.bundles for select using (true);
create policy "insert own bundles" on public.bundles for insert
  with check ((select auth.uid()) = owner_id);
create policy "update own bundles" on public.bundles for update
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "delete own bundles" on public.bundles for delete
  using ((select auth.uid()) = owner_id);

create policy "bundle items readable" on public.bundle_items for select using (true);
create policy "owner adds own items to own bundle" on public.bundle_items for insert
  with check (
    exists (select 1 from public.bundles b where b.id = bundle_id and b.owner_id = (select auth.uid()))
    and exists (select 1 from public.items i where i.id = item_id and i.owner_id = (select auth.uid()))
  );
create policy "owner removes items from own bundle" on public.bundle_items for delete
  using (exists (select 1 from public.bundles b where b.id = bundle_id and b.owner_id = (select auth.uid())));

-------------------------------------------------------------------------------
-- 3. Rentals can target an item OR a bundle; NGO rentals are free
-------------------------------------------------------------------------------
alter table public.rentals
  alter column item_id drop not null,
  add column bundle_id uuid references public.bundles(id) on delete cascade,
  add column ngo_free boolean not null default false,
  add constraint rentals_one_target check (num_nonnulls(item_id, bundle_id) = 1);
create index rentals_bundle_idx on public.rentals (bundle_id);

create or replace function public.rentals_before_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_owner uuid; v_price numeric; v_avail boolean; v_free boolean; v_ngo boolean;
begin
  if new.item_id is not null then
    select owner_id, price_per_day, available, free_for_ngo into v_owner, v_price, v_avail, v_free
    from public.items where id = new.item_id;
    if v_owner is null then raise exception 'Item not found'; end if;
  else
    select owner_id, price_per_day, available, free_for_ngo into v_owner, v_price, v_avail, v_free
    from public.bundles where id = new.bundle_id;
    if v_owner is null then raise exception 'Bundle not found'; end if;
    if not exists (select 1 from public.bundle_items where bundle_id = new.bundle_id) then
      raise exception 'This bundle has no items';
    end if;
    if exists (select 1 from public.bundle_items bi join public.items i on i.id = bi.item_id
               where bi.bundle_id = new.bundle_id and not i.available) then
      raise exception 'An item in this bundle is not available';
    end if;
  end if;
  if not v_avail then raise exception 'This listing is not available'; end if;
  if v_owner = new.renter_id then raise exception 'You cannot rent your own listing'; end if;
  if new.start_date < current_date then raise exception 'Start date is in the past'; end if;

  select ngo_verified into v_ngo from public.profiles where id = new.renter_id;
  new.owner_id := v_owner;
  new.ngo_free := coalesce(v_free, false) and coalesce(v_ngo, false);
  new.total_price := case when new.ngo_free then 0
                          else (new.end_date - new.start_date + 1) * v_price end;
  new.status := 'requested';
  return new;
end $$;

-- Items a rental physically ties up: the item itself, or every item in the bundle.
create or replace function public.rental_item_ids(p_item_id uuid, p_bundle_id uuid)
returns uuid[] language sql stable security definer set search_path = '' as $$
  select case when p_item_id is not null then array[p_item_id]
              else coalesce((select array_agg(item_id) from public.bundle_items where bundle_id = p_bundle_id), '{}')
         end;
$$;

create or replace function public.rentals_before_update()
returns trigger language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); v_items uuid[];
begin
  if new.item_id is distinct from old.item_id or new.bundle_id is distinct from old.bundle_id
     or new.renter_id <> old.renter_id or new.owner_id <> old.owner_id
     or new.start_date <> old.start_date or new.end_date <> old.end_date
     or new.total_price <> old.total_price or new.ngo_free <> old.ngo_free then
    raise exception 'Only status can be changed';
  end if;
  if new.status = old.status then return new; end if;

  -- Item-vs-item overlap is enforced by the no_overlapping_bookings constraint.
  -- Bundles share items, so check those overlaps here when a booking is approved.
  if new.status = 'approved' then
    v_items := public.rental_item_ids(new.item_id, new.bundle_id);
    if exists (
      select 1 from public.rentals r
      where r.id <> new.id and r.status in ('approved', 'active')
        and daterange(r.start_date, r.end_date, '[]') && daterange(new.start_date, new.end_date, '[]')
        and public.rental_item_ids(r.item_id, r.bundle_id) && v_items
    ) then
      raise exception 'These dates overlap an approved booking (no_overlapping_bookings)';
    end if;
  end if;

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

create or replace function public.item_booked_ranges(p_item_id uuid)
returns table(start_date date, end_date date) language sql stable security definer set search_path = '' as $$
  select r.start_date, r.end_date from public.rentals r
  where r.status in ('approved', 'active') and r.end_date >= current_date
    and (r.item_id = p_item_id
         or r.bundle_id in (select bi.bundle_id from public.bundle_items bi where bi.item_id = p_item_id))
  order by r.start_date;
$$;

create or replace function public.bundle_booked_ranges(p_bundle_id uuid)
returns table(start_date date, end_date date) language sql stable security definer set search_path = '' as $$
  with members as (select item_id from public.bundle_items where bundle_id = p_bundle_id)
  select r.start_date, r.end_date from public.rentals r
  where r.status in ('approved', 'active') and r.end_date >= current_date
    and (r.item_id in (select item_id from members)
         or r.bundle_id in (select bi.bundle_id from public.bundle_items bi where bi.item_id in (select item_id from members)))
  order by r.start_date;
$$;

-- Item reviews stay for single-item rentals; bundle rentals are rated via people ratings.
create or replace function public.reviews_before_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  select * into r from public.rentals where id = new.rental_id;
  if r is null then raise exception 'Rental not found'; end if;
  if r.item_id is null then raise exception 'Bundle rentals are rated by rating the owner'; end if;
  if r.renter_id <> new.reviewer_id then raise exception 'Only the renter can review'; end if;
  if r.status <> 'returned' then raise exception 'You can review only after returning the item'; end if;
  new.item_id := r.item_id;
  return new;
end $$;

-------------------------------------------------------------------------------
-- 4. People ratings: owner rates renter, renter rates owner
-------------------------------------------------------------------------------
create table public.user_reviews (
  id uuid primary key default gen_random_uuid(),
  rental_id uuid not null references public.rentals(id) on delete cascade,
  reviewer_id uuid not null references public.profiles(id) on delete cascade,
  reviewee_id uuid not null references public.profiles(id) on delete cascade,
  reviewee_role text not null check (reviewee_role in ('owner', 'renter')),
  rating integer not null check (rating between 1 and 5),
  comment text check (char_length(comment) <= 1000),
  created_at timestamptz not null default now(),
  unique (rental_id, reviewer_id)
);
create index user_reviews_reviewee_idx on public.user_reviews (reviewee_id, created_at desc);
create index user_reviews_reviewer_idx on public.user_reviews (reviewer_id);

create or replace function public.user_reviews_before_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  select * into r from public.rentals where id = new.rental_id;
  if r is null then raise exception 'Rental not found'; end if;
  if r.status <> 'returned' then raise exception 'You can rate only after the item is returned'; end if;
  if new.reviewer_id = r.renter_id then
    new.reviewee_id := r.owner_id; new.reviewee_role := 'owner';
  elsif new.reviewer_id = r.owner_id then
    new.reviewee_id := r.renter_id; new.reviewee_role := 'renter';
  else
    raise exception 'Only the owner or renter can rate this rental';
  end if;
  return new;
end $$;

create trigger user_reviews_before_insert before insert on public.user_reviews
  for each row execute function public.user_reviews_before_insert();

alter table public.user_reviews enable row level security;
create policy "user reviews readable" on public.user_reviews for select using (true);
create policy "party writes user review" on public.user_reviews for insert
  with check ((select auth.uid()) = reviewer_id);

create view public.user_ratings with (security_invoker = true) as
  select reviewee_id as user_id,
         round(avg(rating), 1) as avg_rating,
         count(*)::integer as review_count
  from public.user_reviews
  group by reviewee_id;

-------------------------------------------------------------------------------
-- 5. Wanted posts: renters say what they need, owners offer a listing
-------------------------------------------------------------------------------
create table public.wanted_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 3 and 120),
  description text check (char_length(description) <= 2000),
  category_id integer references public.categories(id),
  city text check (char_length(city) <= 120),
  start_date date,
  end_date date,
  max_price_per_day numeric(10,2) check (max_price_per_day >= 0),
  status text not null default 'open' check (status in ('open', 'fulfilled', 'closed')),
  created_at timestamptz not null default now(),
  check (start_date is null or end_date is null or end_date >= start_date)
);
create index wanted_posts_user_idx on public.wanted_posts (user_id);
create index wanted_posts_status_idx on public.wanted_posts (status, created_at desc);
create index wanted_posts_category_idx on public.wanted_posts (category_id);

create table public.wanted_offers (
  id uuid primary key default gen_random_uuid(),
  wanted_id uuid not null references public.wanted_posts(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  item_id uuid references public.items(id) on delete cascade,
  bundle_id uuid references public.bundles(id) on delete cascade,
  message text check (char_length(message) <= 1000),
  created_at timestamptz not null default now(),
  check (num_nonnulls(item_id, bundle_id) = 1),
  unique (wanted_id, item_id),
  unique (wanted_id, bundle_id)
);
create index wanted_offers_owner_idx on public.wanted_offers (owner_id);
create index wanted_offers_item_idx on public.wanted_offers (item_id);
create index wanted_offers_bundle_idx on public.wanted_offers (bundle_id);

create or replace function public.wanted_offers_before_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
declare p record; v_owner uuid;
begin
  select * into p from public.wanted_posts where id = new.wanted_id;
  if p is null then raise exception 'Request not found'; end if;
  if p.status <> 'open' then raise exception 'This request is no longer open'; end if;
  if p.user_id = new.owner_id then raise exception 'You cannot offer on your own request'; end if;
  if new.item_id is not null then
    select owner_id into v_owner from public.items where id = new.item_id;
  else
    select owner_id into v_owner from public.bundles where id = new.bundle_id;
  end if;
  if v_owner is distinct from new.owner_id then raise exception 'You can only offer your own listings'; end if;
  return new;
end $$;

create trigger wanted_offers_before_insert before insert on public.wanted_offers
  for each row execute function public.wanted_offers_before_insert();

alter table public.wanted_posts enable row level security;
alter table public.wanted_offers enable row level security;

create policy "wanted readable" on public.wanted_posts for select using (true);
create policy "insert own wanted" on public.wanted_posts for insert
  with check ((select auth.uid()) = user_id);
create policy "update own wanted" on public.wanted_posts for update
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "delete own wanted" on public.wanted_posts for delete
  using ((select auth.uid()) = user_id);

create policy "offer parties read offers" on public.wanted_offers for select
  using ((select auth.uid()) = owner_id
         or exists (select 1 from public.wanted_posts w where w.id = wanted_id and w.user_id = (select auth.uid())));
create policy "owner makes offer" on public.wanted_offers for insert
  with check ((select auth.uid()) = owner_id);
create policy "owner withdraws offer" on public.wanted_offers for delete
  using ((select auth.uid()) = owner_id);

-- Public offer counts, without exposing who offered what.
create or replace function public.wanted_offer_counts(p_ids uuid[])
returns table(wanted_id uuid, offer_count integer) language sql stable security definer set search_path = '' as $$
  select o.wanted_id, count(*)::integer from public.wanted_offers o
  where o.wanted_id = any(p_ids) group by o.wanted_id;
$$;

-- Internal helpers are not part of the public API.
revoke execute on function public.rental_item_ids(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.user_reviews_before_insert() from public, anon, authenticated;
revoke execute on function public.wanted_offers_before_insert() from public, anon, authenticated;
revoke execute on function public.profiles_before_update() from public, anon, authenticated;
