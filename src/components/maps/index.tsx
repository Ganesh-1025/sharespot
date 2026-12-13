"use client";

import dynamic from "next/dynamic";

const Loading = () => <div className="h-[280px] w-full animate-pulse rounded-xl bg-stone-100" />;

// Leaflet touches `window`, so load maps only in the browser.
export const ItemsMap = dynamic(() => import("./MapView").then((m) => m.ItemsMap), {
  ssr: false,
  loading: Loading,
});
export const PinMap = dynamic(() => import("./MapView").then((m) => m.PinMap), {
  ssr: false,
  loading: Loading,
});
