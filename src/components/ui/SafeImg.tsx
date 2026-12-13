"use client";

import { useState } from "react";
import { PLACEHOLDER_IMG } from "@/lib/utils";

/**
 * <img> that falls back to the placeholder when the photo is missing or fails to load
 * (hotlinked photo hosts sometimes refuse requests), so a card never shows broken alt text.
 */
export default function SafeImg({
  src,
  alt,
  className,
  loading = "lazy",
}: {
  src?: string | null;
  alt: string;
  className?: string;
  loading?: "lazy" | "eager";
}) {
  const [failed, setFailed] = useState<string | null>(null);
  const url = src && failed !== src ? src : PLACEHOLDER_IMG;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt={alt} className={className} loading={loading} onError={() => src && setFailed(src)} />
  );
}
