-- Extra demo content (2026-12-12): Home Rent + Land Lease categories, verified demo NGOs,
-- NGO donation listings, wanted requests and rides. Demo users have no password and cannot log in.
-- Photos are CC0 from the WordPress Photo Directory (pd.w.org).

-- Categories
insert into public.categories (name, slug, icon)
select v.name, v.slug, v.icon
from (values ('Home Rent', 'home-rent', '🏠'), ('Land Lease', 'land-lease', '🌾')) as v(name, slug, icon)
where not exists (select 1 from public.categories c where c.slug = v.slug);

-- Demo NGOs (verified)
insert into auth.users (id, aud, role, email, raw_user_meta_data, is_sso_user, is_anonymous)
values
  ('a1000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'asha@demo.rentease.local', '{"full_name":"Asha Foundation"}', false, false),
  ('a1000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'akshara@demo.rentease.local', '{"full_name":"Akshara Seva Trust"}', false, false),
  ('a1000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'greenhands@demo.rentease.local', '{"full_name":"Green Hands"}', false, false)
on conflict (id) do nothing;

update public.profiles p set city = v.city, is_ngo = true, ngo_name = v.ngo_name, ngo_reg_no = v.reg, ngo_verified = true
from (values
  ('a1000000-0000-4000-8000-000000000001'::uuid, 'Hyderabad', 'Asha Foundation', 'TS/2014/0042871'),
  ('a1000000-0000-4000-8000-000000000002'::uuid, 'Kakinada', 'Akshara Seva Trust', 'AP/2017/0019354'),
  ('a1000000-0000-4000-8000-000000000003'::uuid, 'Chennai', 'Green Hands', 'TN/2011/0007712')
) as v(id, city, ngo_name, reg)
where p.id = v.id;

-- Listings. Owners: Priya (Hyderabad), Arjun (Bengaluru), Meera (Chennai).
with cat as (select slug, id from public.categories)
insert into public.items (owner_id, category_id, title, description, price_per_day, deposit, images, city, lat, lng, donate_to_ngo, listing_type)
values
  -- Home Rent
  ('71895d1e-9543-4f7b-b354-aca4d387d5c9', (select id from cat where slug = 'home-rent'),
   '2BHK furnished flat, Gachibowli',
   E'Two bedrooms, hall and kitchen on the 3rd floor with lift. Beds, sofa, fridge and washing machine included.\nMonthly rent ₹16,000 (₹600/day for short stays). Family or working professionals preferred.',
   600, 20000, array['https://pd.w.org/2026/05/1276a00258120ad17.48098578-2048x1536.jpeg'],
   'Hyderabad, Gachibowli', 17.4435, 78.3772, false, 'rent'),
  ('4abdfd5b-98db-4aa7-b577-39c3025a7b86', (select id from cat where slug = 'home-rent'),
   '1BHK near Velachery MRTS',
   E'Bright 1BHK, 5 minutes walk from Velachery station. Semi-furnished with sofa set and wardrobe.\nMonthly rent ₹12,000 (₹450/day for short stays). Water and parking included.',
   450, 15000, array['https://pd.w.org/2026/04/47469edc991c570e0.25113231-2048x1536.jpg'],
   'Chennai, Velachery', 12.9791, 80.2209, false, 'rent'),
  ('1a0358a0-3500-47c6-a141-44dc7814e7ce', (select id from cat where slug = 'home-rent'),
   'Weekend farmhouse with pool',
   E'Two-storey farmhouse with a private pool and garden, 40 minutes from the city. Sleeps 8.\nGood for family get-togethers and small parties. No loud music after 10 PM.',
   6000, 5000, array['https://pd.w.org/2026/10/8066adc5e40a1a495.91797813-1536x2048.jpg'],
   'Bengaluru, Devanahalli', 13.2437, 77.7172, false, 'rent'),
  -- Land Lease
  ('71895d1e-9543-4f7b-b354-aca4d387d5c9', (select id from cat where slug = 'land-lease'),
   '2 acres paddy land on lease',
   E'Irrigated paddy land with canal water, two crops a year. Road access to the field.\nLease ₹90,000 per year (about ₹250/day). Minimum lease one season.',
   250, 10000, array['https://pd.w.org/2026/10/7386ae07992640f07.12206926-2048x1536.jpg'],
   'Kakinada, East Godavari', 16.9891, 82.2475, false, 'rent'),
  ('1a0358a0-3500-47c6-a141-44dc7814e7ce', (select id from cat where slug = 'land-lease'),
   '1 acre farm land for vegetables',
   E'Fertile red soil with a borewell and drip lines already laid. Suits vegetables and flowers.\nLease ₹4,500 per month (₹150/day).',
   150, 5000, array['https://pd.w.org/2026/11/5946b01e9e2204c64.45513659-1536x2048.jpeg'],
   'Vijayawada, Gannavaram', 16.5413, 80.8020, false, 'rent'),
  ('4abdfd5b-98db-4aa7-b577-39c3025a7b86', (select id from cat where slug = 'land-lease'),
   'Open plot for events and parking',
   E'Half-acre levelled open plot on the main road. Good for weddings, exhibitions, melas or vehicle parking.\nPower connection available on request.',
   3000, 2000, array['https://pd.w.org/2026/10/2606ad1ee5e119a35.08730292-1580x2048.jpg'],
   'Chennai, Tambaram', 12.9249, 80.1000, false, 'rent'),
  -- Donations for NGOs (free, given away for good)
  ('4abdfd5b-98db-4aa7-b577-39c3025a7b86', (select id from cat where slug = 'books'),
   'Class 6–10 textbooks (set of 25)',
   'State board textbooks and guides in good condition. For a school library or students who need them.',
   0, 0, array['https://pd.w.org/2026/11/436ae93293cf44d7.07251168-1536x2048.jpeg'],
   'Chennai, Adyar', 13.0012, 80.2565, true, 'rent'),
  ('71895d1e-9543-4f7b-b354-aca4d387d5c9', (select id from cat where slug = 'other'),
   '10 school bags for children',
   'Lightly used school bags, cleaned and with working zips. Hoping they reach a children''s home or government school.',
   0, 0, array['https://pd.w.org/2023/07/20764bce5219efe70.91601074-2048x1538.jpg'],
   'Hyderabad, Kukatpally', 17.4948, 78.3996, true, 'rent'),
  ('1a0358a0-3500-47c6-a141-44dc7814e7ce', (select id from cat where slug = 'furniture'),
   'Single bed with mattress and blanket',
   'Wooden single bed with a clean mattress and a warm blanket. For a shelter or hostel.',
   0, 0, array['https://pd.w.org/2025/12/380694bec949b4732.43504106-2048x1536.jpg'],
   'Bengaluru, Indiranagar', 12.9784, 77.6408, true, 'rent');

-- Wanted requests
insert into public.wanted_posts (user_id, title, description, category_id, city, start_date, end_date, max_price_per_day, status)
values
  ('71895d1e-9543-4f7b-b354-aca4d387d5c9', 'Projector for a weekend movie night',
   'Any HD projector with HDMI. Screen not needed, I have a white wall.',
   (select id from public.categories where slug = 'electronics'), 'Hyderabad, Madhapur', '2026-12-19', '2026-12-20', 400, 'open'),
  ('1a0358a0-3500-47c6-a141-44dc7814e7ce', '2-person tent for a Coorg trek',
   'Waterproof tent for two nights. Sleeping bags would be a bonus.',
   (select id from public.categories where slug = 'camping'), 'Bengaluru, Koramangala', '2026-12-26', '2026-12-28', 300, 'open'),
  ('4abdfd5b-98db-4aa7-b577-39c3025a7b86', '1BHK near OMR for 3 months',
   'Working professional, vegetarian, no pets. Need a furnished 1BHK from January.',
   (select id from public.categories where slug = 'home-rent'), 'Chennai, OMR', '2027-01-05', '2027-04-05', 450, 'open'),
  ('a1000000-0000-4000-8000-000000000002', 'Land for a community vegetable garden',
   'Our NGO wants half an acre near Kakinada to grow vegetables with women''s self-help groups.',
   (select id from public.categories where slug = 'land-lease'), 'Kakinada, East Godavari', '2027-01-01', '2027-06-30', 150, 'open');

-- Rides
insert into public.ride_posts (user_id, kind, vehicle, from_city, to_city, depart_date, depart_time, seats, price_per_seat, note, status)
values
  ('71895d1e-9543-4f7b-b354-aca4d387d5c9', 'offer', 'car', 'Hyderabad', 'Vijayawada', '2026-12-19', '07:00', 3, 450,
   'Leaving from Kukatpally. One bag per person please.', 'open'),
  ('4abdfd5b-98db-4aa7-b577-39c3025a7b86', 'request', 'car', 'Chennai', 'Pondicherry', '2026-12-20', '08:30', 2, 350,
   'Two of us going for the weekend. Happy to share fuel.', 'open');
