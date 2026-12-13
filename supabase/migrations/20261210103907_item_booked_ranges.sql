create or replace function public.item_booked_ranges(p_item_id uuid)
returns table (start_date date, end_date date)
language sql stable security definer set search_path = '' as $$
  select r.start_date, r.end_date from public.rentals r
  where r.item_id = p_item_id and r.status in ('approved','active') and r.end_date >= current_date
  order by r.start_date;
$$;
grant execute on function public.item_booked_ranges(uuid) to anon, authenticated;
