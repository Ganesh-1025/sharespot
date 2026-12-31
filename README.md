# ShareSpot

**Borrow more, buy less.** ShareSpot is a peer-to-peer marketplace for people in the same city, with college students first. You can:

- **Find college essentials** first: lab aprons, drafters, calculators, books and Arduino kits
- **Rent** things by the day (books, cameras, tools, furniture, homes, farm land, ready-made bundles)
- **Buy** second-hand items
- **Donate** items to verified NGOs
- **Post a "Wanted"** request and get offers
- **Share rides** between cities
- **Chat** with a seller, owner or ride poster before you decide
- **Ask "Find an item"**, a keyword helper that searches the listings (no AI model)

**Demonstration only:** delivery tracking is simulated, and online payment uses Razorpay test mode, so no real money moves.

Live site: https://rentease-wheat.vercel.app

---

## Tech stack

| Layer | Tool | Used for |
|---|---|---|
| Frontend framework | **Next.js 15** (App Router) | Pages, routing, production build |
| UI library | **React 19** | Components and state |
| Language | **TypeScript** | Type-checked code, fewer runtime bugs |
| Styling | **Tailwind CSS 4** | Styling with utility classes, one shared theme |
| Backend | **Supabase** | Postgres database, login (Auth), photo storage, live chat (Realtime) |
| Payment | **Razorpay** (test mode) | Optional demonstration of online payment |
| Maps | **Leaflet + OpenStreetMap** | Item locations and "near me" map, free with no API key |
| Hosting | **Vercel** | Deploys the site on a global CDN |
| Code quality | **ESLint** | Catches mistakes and bad patterns |

There is no separate backend server. The browser talks to Supabase directly. **Row Level Security** in the database decides who may read or change each row. That is why the business rules live in SQL (see `supabase/migrations`).

---

## Folder structure

```
rentease/
├── src/
│   ├── app/                      Pages. Each folder = one URL (Next.js App Router)
│   │   ├── layout.tsx            Shell on every page: navbar, footer, providers
│   │   ├── page.tsx              Home page  (/)
│   │   ├── globals.css           Theme colours, fonts, shared classes (btn, card, input)
│   │   ├── login/                Sign up and log in
│   │   ├── rent/                 Browse items for rent: search, filter panel, map view
│   │   ├── buy/                  Browse items for sale
│   │   ├── items/
│   │   │   ├── new/              List a new item
│   │   │   └── [id]/             Item details: book, buy, donate, chat · [id]/edit
│   │   ├── rentals/[id]/         One booking: status steps, contact, review
│   │   ├── chats/                Chat list beside the open chat (live)
│   │   ├── wanted/               "Wanted" requests · new · [id] with offers
│   │   ├── chat/                 Chat list, header, messages, message box (also used in bookings)
│   │   ├── rides/                Ride sharing · new · [id] with join requests
│   │   ├── dashboard/            My listings, bookings, sales, donations
│   │   ├── profile/              Edit my profile, NGO details
│   │   └── users/[id]/           Public profile with ratings
│   │
│   ├── components/               Reusable building blocks, grouped by feature
│   │   ├── layout/               Navbar, PageShell, AuthProvider (login state)
│   │   ├── home/                 Home page, sideways rails, hero photos, recently viewed
│   │   ├── items/                ItemCard, ItemForm, BuyPanel, DonationPanel, ChatButton, Saved
│   │   ├── finder/               "Find an item" keyword helper
│   │   ├── rides/                RideCard
│   │   ├── ratings/              Stars, PersonRating, RateForm
│   │   ├── maps/                 Leaflet map (loaded only in the browser)
│   │   └── ui/                   Icon set, SafeImg (image with fallback)
│   │
│   └── lib/                      Shared logic, no UI
│       ├── supabase.ts           The one Supabase client + friendly error messages
│       ├── types.ts              TypeScript types for every table
│       ├── utils.ts              Price formatting, dates, distance, shared query strings
│       ├── finder.ts             Keyword matching for "Find an item"
│       ├── razorpay.ts           Opens the Razorpay test checkout
│       ├── useRequireAuth.ts     Hook: send logged-out users to /login
│       ├── useMyProfile.ts       Hook: load the logged-in user's profile
│       └── recent.ts             "Recently viewed" list in the browser
│
├── supabase/
│   ├── migrations/               Database schema, in order. Tables, triggers, security rules
│   └── seed/                     Demo data (listings, NGOs, bundles) for the presentation
│
├── .env.example                  Which environment variables the app needs
├── next.config.ts                Next.js settings
├── tsconfig.json                 TypeScript settings
├── eslint.config.mjs             Lint rules
├── postcss.config.mjs            Tailwind plugin hook
└── package.json                  Dependencies and scripts
```

`node_modules/` (installed packages) and `.next/` (build output) are created automatically and are not part of the source.

---

## Design

Warm cream pages, warm black buttons and one clay accent, running the full width of the window. Neighbouring sections alternate between cream, a darker cream and black so they stay apart. All colours, buttons, cards and badges are defined once in `src/app/globals.css`.

The home page (`/`) has, top to bottom: the hero with live counts, college essentials, six category tiles, a rail of top-rated rentals, a rail of items for sale, five ways to share, the hand-off steps, and a call to list something. The hero picture (`public/hero/`) and the category pictures (`public/categories/`, made with Google Flow) are fixed files. Items, prices and ratings come from live listings.

## Database (Supabase / Postgres)

Main tables:

| Table | Holds |
|---|---|
| `profiles` | One row per user: name, city, NGO flag. Created automatically on sign-up |
| `contacts` | Phone numbers, shown only to the other side of an approved booking |
| `categories` | College, Books, Electronics, Home Rent, Land Lease and more |
| `items` | Every listing: rent, sale or donation. Bundles store their contents here |
| `rentals` | Bookings with dates, price and status |
| `reviews`, `user_reviews` | Ratings for items and for people |
| `purchase_requests` | Offers to buy a sale item |
| `donation_requests` | NGO requests for donated items |
| `wanted_posts`, `wanted_offers` | "Wanted" requests and the offers made on them |
| `ride_posts`, `ride_responses` | Ride offers/requests and join requests |
| `conversations`, `chat_messages` | Chat about an item, a ride or a Wanted request (live updates through Realtime) |
| `messages` | Chat inside a booking |
| `saved_items` | Each user's saved items |

Rules enforced inside the database (triggers), so nobody can skip them from the browser:

- Booking price is calculated on the server (`days × price per day`)
- Two approved bookings for the same item cannot overlap
- You cannot rent, buy or chat about your own item
- A booking can only move through valid steps:
  `requested → approved → active → returned` (or `rejected` / `cancelled`)
- You can review only after the item is returned, once per booking
- Only verified NGOs can claim donated items

### Booking flow

```
requested ──owner approves──▶ approved ──picked up──▶ active ──returned──▶ returned ──▶ review
     │                            │
     └──── rejected / cancelled ◀─┘
```

---

## Run locally

```bash
npm install
cp .env.example .env.local     # add your Supabase URL and publishable key
npm run dev                    # http://localhost:3000
```

| Script | Does |
|---|---|
| `npm run dev` | Development server with hot reload |
| `npm run build` | Production build (also type-checks) |
| `npm run start` | Serve the production build |
| `npm run lint` | Run ESLint |

To set up a new database, run the files in `supabase/migrations/` in name order, then optionally `supabase/seed/`.
