"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { useRequireAuth } from "@/lib/useRequireAuth";

export default function ProfilePage() {
  const { user } = useRequireAuth();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [isNgo, setIsNgo] = useState(false);
  const [ngoName, setNgoName] = useState("");
  const [ngoReg, setNgoReg] = useState("");
  const [verified, setVerified] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        setName(data?.full_name ?? "");
        setCity(data?.city ?? "");
        setIsNgo(data?.is_ngo ?? false);
        setNgoName(data?.ngo_name ?? "");
        setNgoReg(data?.ngo_reg_no ?? "");
        setVerified(data?.ngo_verified ?? false);
      });
    supabase
      .from("contacts")
      .select("phone")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => setPhone(data?.phone ?? ""));
  }, [user]);

  if (!user) return null;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    const [p, c] = await Promise.all([
      supabase
        .from("profiles")
        .update({
          full_name: name.trim(),
          city: city.trim() || null,
          is_ngo: isNgo,
          ngo_name: isNgo ? ngoName.trim() || null : null,
          ngo_reg_no: isNgo ? ngoReg.trim() || null : null,
        })
        .eq("id", user.id)
        .select("ngo_verified")
        .single(),
      supabase.from("contacts").upsert({ user_id: user.id, phone: phone.trim() || null }),
    ]);
    const error = p.error || c.error;
    setBusy(false);
    if (p.data) setVerified(p.data.ngo_verified);
    setMsg(error ? error.message : "Profile saved.");
  };

  return (
    <div className="mx-auto max-w-md space-y-3">
      <form onSubmit={save} className="card space-y-3">
        <h1 className="text-2xl font-bold">Your profile</h1>
        <p className="text-sm text-stone-500">
          {user.email} · <Link href={`/users/${user.id}`} className="text-brand-700 underline">View public profile</Link>
        </p>
        <div>
          <label className="label">Full name</label>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
        <div>
          <label className="label">Phone</label>
          <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Shared only after a booking is approved" />
        </div>
        <div>
          <label className="label">City</label>
          <input className="input" value={city} onChange={(e) => setCity(e.target.value)} />
        </div>

        <div className="space-y-3 rounded-xl border border-brand-200 bg-brand-50 p-3">
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-brand-600" checked={isNgo} onChange={(e) => setIsNgo(e.target.checked)} />
            <span>
              <span className="font-medium text-brand-900">This account belongs to an NGO</span>
              <span className="block text-brand-800">Verified NGOs can ask for items people donate, for free.</span>
            </span>
          </label>
          {isNgo && (
            <>
              <div>
                <label className="label">Organisation name</label>
                <input className="input" value={ngoName} onChange={(e) => setNgoName(e.target.value)} maxLength={120} required />
              </div>
              <div>
                <label className="label">Registration number (NGO Darpan ID or 12A/80G)</label>
                <input className="input" value={ngoReg} onChange={(e) => setNgoReg(e.target.value)} maxLength={60} required />
              </div>
              <p className={`rounded-lg px-3 py-2 text-sm ${verified ? "bg-brand-600 text-white" : "bg-accent-100 text-accent-900"}`}>
                {verified ? "✓ Verified NGO" : "Pending verification. The ShareSpot team checks your registration before you can ask for donations."}
              </p>
            </>
          )}
        </div>

        {msg && <p className="text-sm text-brand-700">{msg}</p>}
        <button className="btn w-full" disabled={busy}>{busy ? "Saving…" : "Save"}</button>
      </form>
    </div>
  );
}
