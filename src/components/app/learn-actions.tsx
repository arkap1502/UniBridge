"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Icon } from "@/components/app/icons";
import { RequestError, postJson } from "@/lib/client/api";

export function VideoProgressButton({
  videoId,
  completed,
  durationSec,
}: {
  videoId: string;
  completed: boolean;
  durationSec: number | null;
}) {
  const router = useRouter();
  const [done, setDone] = useState(completed);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function mark() {
    setBusy(true);
    setError(null);
    try {
      await postJson(`/api/v1/student/videos/${videoId}/progress`, {
        secondsWatched: durationSec ?? 60,
        completed: true,
      });
      setDone(true);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof RequestError ? caught.message : "Could not save progress.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-deep">
        <Icon name="checkCircle" className="h-3.5 w-3.5" /> Completed
      </span>
    );
  }

  return (
    <span className="inline-flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={mark}
        disabled={busy}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 text-[11px] font-semibold text-ink transition hover:border-teal/50 hover:text-teal-deep disabled:opacity-50"
      >
        <Icon name="check" className="h-3 w-3" /> {busy ? "Saving…" : "Mark watched"}
      </button>
      {error ? <span className="text-[10.5px] text-danger">{error}</span> : null}
    </span>
  );
}

export function MarkAllReadButton({ unread }: { unread: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function mark() {
    setBusy(true);
    setError(null);
    try {
      await postJson("/api/v1/student/notifications", {});
      router.refresh();
    } catch (caught) {
      setError(caught instanceof RequestError ? caught.message : "Could not update notifications.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={mark}
        disabled={busy || unread === 0}
        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-[12px] font-semibold text-ink transition hover:bg-mist disabled:opacity-40"
      >
        <Icon name="check" className="h-3.5 w-3.5" /> {busy ? "Saving…" : "Mark all read"}
      </button>
      {error ? <span className="text-[10.5px] text-danger">{error}</span> : null}
    </span>
  );
}
