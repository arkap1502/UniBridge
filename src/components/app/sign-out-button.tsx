"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { postJson } from "@/lib/client/api";
import { cx } from "@/lib/cx";

export function SignOutButton({ onDark = false }: { onDark?: boolean }) {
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
      className={cx(
        "inline-flex items-center gap-1.5 rounded-lg px-3 text-[12px] font-semibold transition disabled:opacity-60",
        onDark
          ? "h-8 border border-white/20 text-white/70 hover:border-white/35 hover:text-white"
          : "h-9 border border-line bg-white text-ink hover:border-[#cbd5e1] hover:bg-mist",
      )}
    >
      <svg viewBox="0 0 20 20" aria-hidden="true" className="h-4 w-4">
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
