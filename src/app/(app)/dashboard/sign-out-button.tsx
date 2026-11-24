"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { postJson } from "@/lib/client/api";

export function SignOutButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function signOut() {
    setLoading(true);
    try {
      await postJson("/api/v1/auth/logout", {});
    } catch {
      // Even if the request fails, send the user back to the sign-in screen.
    }
    router.replace("/login?notice=signedout");
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={signOut}
      disabled={loading}
      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-[13px] font-semibold text-ink transition hover:border-[#cbd5e1] hover:bg-mist disabled:opacity-60"
    >
      <svg viewBox="0 0 20 20" aria-hidden="true" className="h-4 w-4 text-slate-ink">
        <path
          d="M12 4.5H5.5v11H12M9.5 10H17m0 0l-2.8-2.8M17 10l-2.8 2.8"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {loading ? "Signing out…" : "Sign out"}
    </button>
  );
}
