"use client";

import { useEffect, useState } from "react";
import { supabase } from "./supabase";
import { useAuth } from "@/components/layout/AuthProvider";
import type { Profile } from "./types";

/** The signed-in user's profile row (null while loading or signed out). */
export function useMyProfile() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  useEffect(() => {
    if (!user) return setProfile(null);
    supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => setProfile(data as Profile | null));
  }, [user]);
  return profile;
}
