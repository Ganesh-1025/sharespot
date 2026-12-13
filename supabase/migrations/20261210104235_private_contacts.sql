create table public.contacts (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  phone text
);
alter table public.contacts enable row level security;

create policy "own or booking party reads contact" on public.contacts for select to authenticated
using (
  user_id = (select auth.uid())
  or exists (
    select 1 from public.rentals r
    where r.status in ('approved','active')
      and ((r.owner_id = (select auth.uid()) and r.renter_id = contacts.user_id)
        or (r.renter_id = (select auth.uid()) and r.owner_id = contacts.user_id))
  )
);
create policy "insert own contact" on public.contacts for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "update own contact" on public.contacts for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

alter table public.profiles drop column phone;
