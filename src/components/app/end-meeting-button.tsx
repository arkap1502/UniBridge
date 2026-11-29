"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Icon } from "@/components/app/icons";
import { postJson, RequestError } from "@/lib/client/api";

/** Hangs a room up from the list: ends it for everyone in it. */
export function EndMeetingButton({ code, title }: { code: string; title: string }) {
  const router = useRouter();
  const [armed, setArmed] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // A second thought is easy: the confirmation times out on its own.
  useEffect(() => {
    if (!armed) return;
    const timer = setTimeout(() => setArmed(false), 5000);
    return () => clearTimeout(timer);
  }, [armed]);

  async function end() {
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      await postJson(`/api/v1/meetings/${code}/end`);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof RequestError ? cause.message : "Could not end the room.");
      setPending(false);
      setArmed(false);
    }
  }

  if (!armed) {
    return (
      <button
        type="button"
        onClick={() => setArmed(true)}
        aria-label={`End ${title}`}
        title={error ?? "End room"}
        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-white text-danger transition hover:border-danger/40 hover:bg-danger-tint"
      >
        <Icon name="logout" className="h-4 w-4" />
      </button>
    );
  }

  return (
    <span className="inline-flex shrink-0 items-center gap-1">
      <button
        type="button"
        onClick={() => void end()}
        disabled={pending}
        aria-label={`Confirm ending ${title}`}
        className="inline-flex h-8 items-center rounded-lg bg-danger px-2.5 text-[11.5px] font-semibold text-white transition hover:brightness-95 disabled:opacity-60"
      >
        {pending ? "Ending…" : "End room?"}
      </button>
      <button
        type="button"
        onClick={() => setArmed(false)}
        aria-label="Cancel"
        title="Cancel"
        className="inline-flex h-8 w-6 items-center justify-center rounded-lg border border-line bg-white text-[13px] font-semibold text-slate-ink transition hover:bg-mist"
      >
        ×
      </button>
    </span>
  );
}
