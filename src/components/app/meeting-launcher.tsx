"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Icon } from "@/components/app/icons";
import { postJson, RequestError } from "@/lib/client/api";

const fieldClass =
  "h-10 w-full rounded-xl border border-line bg-white px-3 text-[12.5px] text-ink outline-none transition placeholder:text-muted focus:border-teal focus:ring-4 focus:ring-teal/15";

export function NewMeetingForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = String(form.get("title") ?? "").trim();

    setPending(true);
    setError(null);
    try {
      const meeting = await postJson<{ code: string }>("/api/v1/meetings", { title });
      router.push(`/meet/${meeting.code}`);
    } catch (cause) {
      setError(cause instanceof RequestError ? cause.message : "Could not create the meeting.");
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-2.5">
      <label className="block text-[11.5px] font-semibold text-ink" htmlFor="meeting-title">
        Meeting name
      </label>
      <input
        id="meeting-title"
        name="title"
        required
        minLength={3}
        maxLength={120}
        placeholder="Placement prep with CSE final year"
        className={fieldClass}
      />
      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-teal text-[13px] font-semibold text-white transition hover:bg-teal-deep disabled:opacity-60"
      >
        <Icon name="video" className="h-4 w-4" />
        {pending ? "Opening room…" : "Start an instant meeting"}
      </button>
      {error ? <p className="text-[11.5px] font-medium text-[#b42318]">{error}</p> : null}
    </form>
  );
}

export function JoinByCodeForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const code = String(form.get("code") ?? "")
      .trim()
      .toLowerCase();
    if (!/^[a-z]{3}-?[a-z]{4}-?[a-z]{3}$/.test(code)) {
      setError("A room code looks like abc-defg-hij.");
      return;
    }
    setPending(true);
    const normalised = code.includes("-")
      ? code
      : `${code.slice(0, 3)}-${code.slice(3, 7)}-${code.slice(7)}`;
    router.push(`/meet/${normalised}`);
  }

  return (
    <form onSubmit={submit} className="space-y-2.5">
      <label className="block text-[11.5px] font-semibold text-ink" htmlFor="meeting-code">
        Have a room code?
      </label>
      <input
        id="meeting-code"
        name="code"
        required
        placeholder="abc-defg-hij"
        autoComplete="off"
        spellCheck={false}
        className={`${fieldClass} font-mono tracking-wide`}
      />
      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-line bg-white text-[13px] font-semibold text-ink transition hover:bg-mist disabled:opacity-60"
      >
        <Icon name="arrowRight" className="h-4 w-4" />
        Join a room
      </button>
      {error ? <p className="text-[11.5px] font-medium text-[#b42318]">{error}</p> : null}
    </form>
  );
}
