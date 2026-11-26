"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { cx } from "@/lib/cx";

/**
 * Development-only: flips the preview between the student and college designs
 * without signing in. Writes a plain dev cookie and refreshes the route.
 */
export function PreviewRoleSwitch({ current }: { current: "student" | "college" }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [selected, setSelected] = useState(current);

  function choose(role: "student" | "college") {
    if (role === selected) return;
    setSelected(role);
    document.cookie = `ub.preview.role=${role}; path=/; max-age=86400; samesite=lax`;
    startTransition(() => {
      router.push(role === "college" ? "/college" : "/dashboard");
      router.refresh();
    });
  }

  return (
    <div
      className={cx(
        "inline-flex items-center rounded-lg border border-amber/40 bg-white/70 p-0.5",
        pending && "opacity-60",
      )}
    >
      {(["student", "college"] as const).map((role) => (
        <button
          key={role}
          type="button"
          onClick={() => choose(role)}
          disabled={pending}
          className={cx(
            "rounded-[6px] px-2.5 py-1 text-[11.5px] font-semibold capitalize transition",
            selected === role ? "bg-ink text-white" : "text-[#92400e] hover:bg-white",
          )}
        >
          {role}
        </button>
      ))}
    </div>
  );
}
