-- Ride sharing: "I'm going from A to B, anyone want to come?" (offer)
-- and "I want to go from A to B, I'll pay" (request). Others respond; the poster accepts or declines.

create table public.ride_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('offer', 'request')),
  vehicle text not null default 'bike' check (vehicle in ('bike', 'scooter', 'car', 'auto', 'other')),
  from_city text not null check (char_length(from_city) between 2 and 120),
  to_city text not null check (char_length(to_city) between 2 and 120),
  depart_date date not null,
  depart_time time,
  seats smallint not null default 1 check (seats between 1 and 6),
  price_per_seat numeric(10,2) check (price_per_seat >= 0),
  note text check (char_length(note) <= 1000),
  status text not null default 'open' check (status in ('open', 'full', 'closed')),
  created_at timestamptz not null default now()
);
create index ride_posts_user_idx on public.ride_posts (user_id);
create index ride_posts_open_idx on public.ride_posts (status, depart_date);

-- Poster's phone, kept apart so it is never public.
create table public.ride_post_contacts (
  ride_id uuid primary key references public.ride_posts(id) on delete cascade,
  phone text not null check (phone ~ '^[0-9+ -]{7,20}$')
);

create table public.ride_responses (
  id uuid primary key default gen_random_uuid(),
  ride_id uuid not null references public.ride_posts(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  seats smallint not null default 1 check (seats between 1 and 6),
  offered_price numeric(10,2) check (offered_price >= 0),
  message text check (char_length(message) <= 1000),
  phone text not null check (phone ~ '^[0-9+ -]{7,20}$'),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  unique (ride_id, user_id)
);
create index ride_responses_user_idx on public.ride_responses (user_id);

create or replace function public.ride_responses_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
declare p record;
begin
  select * into p from public.ride_posts where id = new.ride_id;
  if p is null then raise exception 'Ride not found'; end if;
  if tg_op = 'INSERT' then
    if p.status <> 'open' then raise exception 'This ride is no longer open'; end if;
    if p.user_id = new.user_id then raise exception 'You cannot respond to your own ride'; end if;
    new.status := 'pending';
  else
    -- Only the poster changes a response, and only its status.
    if (select auth.uid()) is distinct from p.user_id then raise exception 'Only the poster can accept or decline'; end if;
    if (new.ride_id, new.user_id, new.seats, new.offered_price, new.message, new.phone, new.created_at)
       is distinct from (old.ride_id, old.user_id, old.seats, old.offered_price, old.message, old.phone, old.created_at) then
      raise exception 'Only the status can change';
    end if;
  end if;
  return new;
end $$;

create trigger ride_responses_guard before insert or update on public.ride_responses
  for each row execute function public.ride_responses_guard();

alter table public.ride_posts enable row level security;
alter table public.ride_post_contacts enable row level security;
alter table public.ride_responses enable row level security;

create policy "rides readable" on public.ride_posts for select using (true);
create policy "insert own ride" on public.ride_posts for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "update own ride" on public.ride_posts for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "delete own ride" on public.ride_posts for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Poster sees their own phone; an accepted rider sees it too.
create policy "contact visible to poster and accepted" on public.ride_post_contacts for select to authenticated
  using (
    exists (select 1 from public.ride_posts r where r.id = ride_id and r.user_id = (select auth.uid()))
    or exists (select 1 from public.ride_responses x where x.ride_id = ride_post_contacts.ride_id
               and x.user_id = (select auth.uid()) and x.status = 'accepted')
  );
create policy "poster sets contact" on public.ride_post_contacts for insert to authenticated
  with check (exists (select 1 from public.ride_posts r where r.id = ride_id and r.user_id = (select auth.uid())));
create policy "poster updates contact" on public.ride_post_contacts for update to authenticated
  using (exists (select 1 from public.ride_posts r where r.id = ride_id and r.user_id = (select auth.uid())));

create policy "parties read responses" on public.ride_responses for select to authenticated
  using ((select auth.uid()) = user_id
         or exists (select 1 from public.ride_posts r where r.id = ride_id and r.user_id = (select auth.uid())));
create policy "respond as self" on public.ride_responses for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "poster decides" on public.ride_responses for update to authenticated
  using (exists (select 1 from public.ride_posts r where r.id = ride_id and r.user_id = (select auth.uid())));
create policy "responder withdraws" on public.ride_responses for delete to authenticated
  using ((select auth.uid()) = user_id);

grant select on public.ride_posts to anon, authenticated;
grant insert, update, delete on public.ride_posts to authenticated;
grant select, insert, update on public.ride_post_contacts to authenticated;
grant select, insert, update, delete on public.ride_responses to authenticated;

-- Public response counts, without exposing who responded.
create or replace function public.ride_response_counts(p_ids uuid[])
returns table(ride_id uuid, response_count integer) language sql stable security definer set search_path = '' as $$
  select r.ride_id, count(*)::integer from public.ride_responses r
  where r.ride_id = any(p_ids) group by r.ride_id;
$$;

revoke execute on function public.ride_responses_guard() from public, anon, authenticated;
