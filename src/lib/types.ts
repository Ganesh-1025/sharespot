export type Category = {
  id: number;
  name: string;
  slug: string;
  icon: string | null;
};

export type Profile = {
  id: string;
  full_name: string | null;
  city: string | null;
  avatar_url: string | null;
  is_ngo?: boolean;
  ngo_name?: string | null;
  ngo_reg_no?: string | null;
  ngo_verified?: boolean;
};

export type BundlePart = { name: string; qty: number };

export type Item = {
  id: string;
  owner_id: string;
  category_id: number;
  title: string;
  description: string | null;
  price_per_day: number;
  deposit: number;
  images: string[];
  city: string | null;
  lat: number | null;
  lng: number | null;
  available: boolean;
  donate_to_ngo: boolean;
  donated_to: string | null;
  donated_at: string | null;
  listing_type: "rent" | "sale";
  sale_price: number | null;
  condition: ItemCondition | null;
  sold_to: string | null;
  sold_at: string | null;
  bundle_contents: BundlePart[] | null;
  created_at: string;
  categories?: Pick<Category, "name" | "icon"> | null;
  owner?: Pick<Profile, "full_name" | "city"> | null;
};

export type RentalStatus =
  | "requested"
  | "approved"
  | "rejected"
  | "active"
  | "returned"
  | "cancelled";

export type Rental = {
  id: string;
  item_id: string;
  renter_id: string;
  owner_id: string;
  start_date: string;
  end_date: string;
  total_price: number;
  status: RentalStatus;
  note: string | null;
  created_at: string;
  items?: Pick<Item, "id" | "title" | "images" | "price_per_day" | "deposit" | "bundle_contents"> | null;
  renter?: Pick<Profile, "full_name"> | null;
  owner?: Pick<Profile, "full_name"> | null;
};

export type Review = {
  id: string;
  rental_id: string;
  item_id: string;
  reviewer_id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  reviewer?: Pick<Profile, "full_name"> | null;
};

export type Message = {
  id: number;
  rental_id: string;
  sender_id: string;
  body: string;
  created_at: string;
};

export type Rating = { item_id: string; avg_rating: number; review_count: number };

export type UserReview = {
  id: string;
  rental_id: string;
  reviewer_id: string;
  reviewee_id: string;
  reviewee_role: "owner" | "renter";
  rating: number;
  comment: string | null;
  created_at: string;
  reviewer?: Pick<Profile, "full_name"> | null;
};

export type UserRating = { user_id: string; avg_rating: number; review_count: number };

export type WantedStatus = "open" | "fulfilled" | "closed";

export type WantedPost = {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  category_id: number | null;
  city: string | null;
  start_date: string | null;
  end_date: string | null;
  max_price_per_day: number | null;
  status: WantedStatus;
  created_at: string;
  categories?: Pick<Category, "name" | "icon"> | null;
  poster?: Pick<Profile, "full_name"> | null;
};

export type WantedOffer = {
  id: string;
  wanted_id: string;
  owner_id: string;
  item_id: string;
  message: string | null;
  created_at: string;
  owner?: Pick<Profile, "full_name"> | null;
  items?: Pick<Item, "id" | "title" | "images" | "price_per_day" | "city"> | null;
};

export type RideKind = "offer" | "request";
export type RideVehicle = "bike" | "scooter" | "car" | "auto" | "other";
export type RideStatus = "open" | "full" | "closed";

export type RidePost = {
  id: string;
  user_id: string;
  kind: RideKind;
  vehicle: RideVehicle;
  from_city: string;
  to_city: string;
  depart_date: string;
  depart_time: string | null;
  seats: number;
  price_per_seat: number | null;
  note: string | null;
  status: RideStatus;
  created_at: string;
  poster?: Pick<Profile, "full_name"> | null;
};

export type RideResponse = {
  id: string;
  ride_id: string;
  user_id: string;
  seats: number;
  offered_price: number | null;
  message: string | null;
  phone: string;
  status: "pending" | "accepted" | "declined";
  created_at: string;
  rider?: Pick<Profile, "full_name"> | null;
};

export type DonationRequest = {
  id: string;
  item_id: string;
  ngo_id: string;
  message: string | null;
  phone: string;
  status: "pending" | "accepted" | "declined";
  created_at: string;
  ngo?: Pick<Profile, "full_name" | "ngo_name"> | null;
  items?: Pick<Item, "id" | "title" | "images" | "owner_id"> | null;
};

export type ItemCondition = "new" | "like_new" | "good" | "fair";

export type PurchaseRequest = {
  id: string;
  item_id: string;
  buyer_id: string;
  offer_price: number;
  message: string | null;
  phone: string;
  status: "pending" | "accepted" | "declined";
  created_at: string;
  buyer?: Pick<Profile, "full_name"> | null;
  items?: Pick<Item, "id" | "title" | "images" | "owner_id" | "sale_price"> | null;
};

/** A chat about an item, a ride or a Wanted request: exactly one of the three ids is set. The seller is whoever posted it. */
export type Conversation = {
  id: string;
  item_id: string | null;
  ride_id: string | null;
  wanted_id: string | null;
  buyer_id: string;
  seller_id: string;
  created_at: string;
  last_message_at: string;
  items?: Pick<Item, "id" | "title" | "images" | "listing_type" | "price_per_day" | "sale_price" | "donate_to_ngo"> | null;
  ride?: Pick<RidePost, "id" | "kind" | "vehicle" | "from_city" | "to_city" | "depart_date" | "depart_time" | "price_per_seat"> | null;
  wanted?: Pick<WantedPost, "id" | "title" | "city" | "max_price_per_day"> | null;
  buyer?: Pick<Profile, "full_name"> | null;
  seller?: Pick<Profile, "full_name"> | null;
};

export type ChatMessage = {
  id: number;
  conversation_id: string;
  sender_id: string;
  body: string;
  created_at: string;
};
