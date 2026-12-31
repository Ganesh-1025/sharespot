"use client";

import { useEffect } from "react";
import { MapContainer, TileLayer, CircleMarker, Popup, useMap, useMapEvents } from "react-leaflet";
import Link from "next/link";
import type { Item } from "@/lib/types";
import { inr } from "@/lib/utils";

const INDIA: [number, number] = [20.59, 78.96];
const TILE = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

/** Keeps every item in view, or centres on the visitor once they share their location. */
function FitItems({ items, me }: { items: Item[]; me?: { lat: number; lng: number } | null }) {
  const map = useMap();
  useEffect(() => {
    if (me) {
      map.setView([me.lat, me.lng], 11);
      return;
    }
    const points = items.filter((i) => i.lat != null && i.lng != null).map((i): [number, number] => [i.lat!, i.lng!]);
    if (points.length) map.fitBounds(points, { padding: [40, 40], maxZoom: 13 });
  }, [map, items, me]);
  return null;
}

/** Map of many items with popups. */
export function ItemsMap({
  items,
  me,
  height = 480,
}: {
  items: Item[];
  me?: { lat: number; lng: number } | null;
  height?: number;
}) {
  const located = items.filter((i) => i.lat != null && i.lng != null);
  return (
    <MapContainer
      center={INDIA}
      zoom={5}
      style={{ height, width: "100%" }}
      className="rounded-2xl"
    >
      <FitItems items={items} me={me} />
      <TileLayer url={TILE} attribution={ATTR} />
      {me && (
        <CircleMarker center={[me.lat, me.lng]} radius={8} pathOptions={{ color: "#0284c7", fillOpacity: 0.8 }}>
          <Popup>You are here</Popup>
        </CircleMarker>
      )}
      {located.map((i) => (
        <CircleMarker
          key={i.id}
          center={[i.lat!, i.lng!]}
          radius={10}
          pathOptions={{ color: "#ffffff", weight: 2, fillColor: "#1f1e1d", fillOpacity: 0.95 }}
        >
          <Popup>
            <div className="space-y-1">
              <p className="font-semibold">{i.title}</p>
              <p>{inr(i.price_per_day)}/day</p>
              <Link href={`/items/${i.id}`} className="text-brand-700 underline">
                View item
              </Link>
            </div>
          </Popup>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}

/** Single-pin map; clickable when onPick is given. */
export function PinMap({
  lat,
  lng,
  onPick,
  height = 280,
}: {
  lat: number | null;
  lng: number | null;
  onPick?: (lat: number, lng: number) => void;
  height?: number;
}) {
  const has = lat != null && lng != null;
  return (
    <MapContainer
      key={has ? "set" : "unset"}
      center={has ? [lat!, lng!] : INDIA}
      zoom={has ? 13 : 5}
      style={{ height, width: "100%" }}
      className="rounded-xl"
    >
      <TileLayer url={TILE} attribution={ATTR} />
      {onPick && <ClickHandler onPick={onPick} />}
      {has && (
        <CircleMarker center={[lat!, lng!]} radius={10} pathOptions={{ color: "#ffffff", weight: 2, fillColor: "#1f1e1d", fillOpacity: 0.95 }} />
      )}
    </MapContainer>
  );
}

function ClickHandler({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({ click: (e) => onPick(e.latlng.lat, e.latlng.lng) });
  return null;
}
