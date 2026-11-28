"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";

import { Icon } from "@/components/app/icons";
import { deleteJson, patchJson, postJson, RequestError } from "@/lib/client/api";
import { cx } from "@/lib/cx";

type Tone = "primary" | "quiet" | "danger";

const toneClass: Record<Tone, string> = {
  primary: "bg-teal text-white hover:bg-teal-deep",
  quiet: "border border-line bg-white text-ink hover:bg-mist",
  danger: "border border-[#f3d6d6] bg-white text-[#b42318] hover:bg-[#fef3f2]",
};

function ActionButton({
  label,
  onClick,
  pending,
  tone = "quiet",
}: {
  label: string;
  onClick: () => void;
  pending: boolean;
  tone?: Tone;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={pending}
      className={cx(
        "inline-flex h-8 items-center rounded-lg px-2.5 text-[11.5px] font-semibold transition disabled:opacity-50",
        toneClass[tone],
      )}
    >
      {pending ? "Working…" : label}
    </button>
  );
}

function useAction() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<unknown>) {
    setPending(true);
    setError(null);
    try {
      await action();
      router.refresh();
    } catch (cause) {
      setError(cause instanceof RequestError ? cause.message : "Something went wrong.");
    } finally {
      setPending(false);
    }
  }

  return { pending, error, run };
}

function InlineError({ error }: { error: string | null }) {
  if (!error) return null;
  return <p className="mt-1 text-[11px] font-medium text-[#b42318]">{error}</p>;
}

/* ------------------------------------------------------------- student side */

export function BorrowButton({ bookId }: { bookId: string }) {
  const { pending, error, run } = useAction();
  return (
    <div>
      <ActionButton
        label="Borrow"
        pending={pending}
        tone="primary"
        onClick={() => run(() => postJson(`/api/v1/student/books/${bookId}/borrow`))}
      />
      <InlineError error={error} />
    </div>
  );
}

export function ReserveButton({ bookId }: { bookId: string }) {
  const { pending, error, run } = useAction();
  return (
    <div>
      <ActionButton
        label="Reserve"
        pending={pending}
        onClick={() => run(() => postJson(`/api/v1/student/books/${bookId}/reserve`))}
      />
      <InlineError error={error} />
    </div>
  );
}

export function ReturnButton({ bookId }: { bookId: string }) {
  const { pending, error, run } = useAction();
  return (
    <div>
      <ActionButton
        label="Return"
        pending={pending}
        tone="quiet"
        onClick={() => run(() => postJson(`/api/v1/student/books/${bookId}/return`))}
      />
      <InlineError error={error} />
    </div>
  );
}

export function CancelHoldButton({ reservationId }: { reservationId: string }) {
  const { pending, error, run } = useAction();
  return (
    <div>
      <ActionButton
        label="Cancel"
        pending={pending}
        tone="danger"
        onClick={() => run(() => deleteJson(`/api/v1/student/library/reservations/${reservationId}`))}
      />
      <InlineError error={error} />
    </div>
  );
}

const fieldClass =
  "h-9 w-full rounded-lg border border-line bg-white px-3 text-[12.5px] text-ink outline-none transition placeholder:text-muted focus:border-teal focus:ring-4 focus:ring-teal/15";

export function BookRequestForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const payload = {
      title: String(form.get("title") ?? "").trim(),
      author: String(form.get("author") ?? "").trim() || undefined,
      subject: String(form.get("subject") ?? "").trim() || undefined,
      semester: form.get("semester") ? Number(form.get("semester")) : undefined,
      note: String(form.get("note") ?? "").trim() || undefined,
    };

    setPending(true);
    setError(null);
    try {
      await postJson("/api/v1/student/library/requests", payload);
      event.currentTarget.reset();
      setDone(true);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof RequestError ? cause.message : "Could not send the request.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-2.5">
      <input name="title" required placeholder="Book title" aria-label="Book title" className={fieldClass} />
      <div className="grid grid-cols-2 gap-2">
        <input name="author" placeholder="Author (optional)" aria-label="Author" className={fieldClass} />
        <input name="subject" placeholder="Subject" aria-label="Subject" className={fieldClass} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <input
          name="semester"
          type="number"
          min={1}
          max={10}
          placeholder="Semester"
          aria-label="Semester"
          className={fieldClass}
        />
        <input name="note" placeholder="Why do you need it?" aria-label="Note" className={fieldClass} />
      </div>
      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-teal text-[12.5px] font-semibold text-white transition hover:bg-teal-deep disabled:opacity-60"
      >
        <Icon name="plus" className="h-3.5 w-3.5" /> {pending ? "Sending…" : "Request a book"}
      </button>
      {done ? (
        <p className="text-[11px] font-medium text-teal-deep">
          Sent. The library desk will review it.
        </p>
      ) : null}
      <InlineError error={error} />
    </form>
  );
}

/* -------------------------------------------------------------- staff side */

export function HoldActions({
  reservationId,
  status,
}: {
  reservationId: string;
  status: "PENDING" | "READY";
}) {
  const { pending, error, run } = useAction();
  const act = (action: "READY" | "FULFIL" | "CANCEL") =>
    run(() => patchJson(`/api/v1/college/library/reservations/${reservationId}`, { action }));

  return (
    <div className="flex flex-wrap gap-1.5">
      {status === "PENDING" ? (
        <ActionButton label="Ready" pending={pending} onClick={() => act("READY")} />
      ) : null}
      <ActionButton label="Issue" pending={pending} tone="primary" onClick={() => act("FULFIL")} />
      <ActionButton label="Cancel" pending={pending} tone="danger" onClick={() => act("CANCEL")} />
      {error ? <span className="text-[11px] font-medium text-[#b42318]">{error}</span> : null}
    </div>
  );
}

export function RequestDecision({ requestId }: { requestId: string }) {
  const { pending, error, run } = useAction();
  const decide = (decision: "APPROVED" | "REJECTED") =>
    run(() => patchJson(`/api/v1/college/library/requests/${requestId}`, { decision }));

  return (
    <div className="flex flex-wrap gap-1.5">
      <ActionButton label="Approve" pending={pending} tone="primary" onClick={() => decide("APPROVED")} />
      <ActionButton label="Decline" pending={pending} tone="danger" onClick={() => decide("REJECTED")} />
      {error ? <span className="text-[11px] font-medium text-[#b42318]">{error}</span> : null}
    </div>
  );
}

export function SendRemindersButton({ due }: { due: number }) {
  const [result, setResult] = useState<ReactNode>(null);
  const { pending, error, run } = useAction();

  return (
    <div>
      <ActionButton
        label={due > 0 ? `Send ${due} reminder${due === 1 ? "" : "s"}` : "Send reminders"}
        pending={pending}
        tone="primary"
        onClick={() =>
          run(async () => {
            const outcome = await postJson<{ reminded: number; alreadySent: number }>(
              "/api/v1/college/library/reminders",
            );
            setResult(
              `${outcome.reminded} sent${outcome.alreadySent ? `, ${outcome.alreadySent} already nudged today` : ""}.`,
            );
          })
        }
      />
      {result ? <p className="mt-1 text-[11px] font-medium text-teal-deep">{result}</p> : null}
      <InlineError error={error} />
    </div>
  );
}

export function AddBookForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError(null);
    try {
      await postJson("/api/v1/college/library/books", {
        title: String(form.get("title") ?? "").trim(),
        author: String(form.get("author") ?? "").trim() || undefined,
        category: String(form.get("category") ?? "").trim() || undefined,
        subject: String(form.get("subject") ?? "").trim() || undefined,
        semester: form.get("semester") ? Number(form.get("semester")) : undefined,
        shelfLocation: String(form.get("shelfLocation") ?? "").trim() || undefined,
        totalCopies: Number(form.get("totalCopies") ?? 1),
      });
      event.currentTarget.reset();
      router.refresh();
    } catch (cause) {
      setError(cause instanceof RequestError ? cause.message : "Could not add the title.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-2.5 sm:grid-cols-2">
      <input name="title" required placeholder="Title" aria-label="Title" className={fieldClass} />
      <input name="author" placeholder="Author" aria-label="Author" className={fieldClass} />
      <input name="category" placeholder="Category" aria-label="Category" className={fieldClass} />
      <input name="subject" placeholder="Subject" aria-label="Subject" className={fieldClass} />
      <input
        name="shelfLocation"
        placeholder="Shelf"
        aria-label="Shelf location"
        className={fieldClass}
      />
      <div className="grid grid-cols-2 gap-2">
        <input
          name="semester"
          type="number"
          min={1}
          max={10}
          placeholder="Semester"
          aria-label="Semester"
          className={fieldClass}
        />
        <input
          name="totalCopies"
          type="number"
          min={1}
          defaultValue={1}
          aria-label="Copies"
          className={fieldClass}
        />
      </div>
      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-teal px-3 text-[12.5px] font-semibold text-white transition hover:bg-teal-deep disabled:opacity-60 sm:col-span-2"
      >
        <Icon name="plus" className="h-3.5 w-3.5" /> {pending ? "Adding…" : "Add to catalogue"}
      </button>
      {error ? (
        <p className="text-[11px] font-medium text-[#b42318] sm:col-span-2">{error}</p>
      ) : null}
    </form>
  );
}

const TYPE_OPTIONS = ["NOTES", "QUESTION_PAPER", "JOURNAL", "SYLLABUS", "OTHER"] as const;

export function ResourceForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError(null);
    try {
      await postJson("/api/v1/college/library/resources", {
        title: String(form.get("title") ?? "").trim(),
        type: String(form.get("type") ?? "NOTES"),
        subject: String(form.get("subject") ?? "").trim() || undefined,
        semester: form.get("semester") ? Number(form.get("semester")) : undefined,
        description: String(form.get("description") ?? "").trim() || undefined,
        storageKey: String(form.get("storageKey") ?? "").trim(),
        mimeType: "application/pdf",
      });
      event.currentTarget.reset();
      router.refresh();
    } catch (cause) {
      setError(cause instanceof RequestError ? cause.message : "Could not add the resource.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-2.5 sm:grid-cols-2">
      <input name="title" required placeholder="Title" aria-label="Title" className={fieldClass} />
      <select name="type" aria-label="Type" className={fieldClass} defaultValue="NOTES">
        {TYPE_OPTIONS.map((type) => (
          <option key={type} value={type}>
            {type.replace("_", " ").toLowerCase()}
          </option>
        ))}
      </select>
      <input name="subject" placeholder="Subject" aria-label="Subject" className={fieldClass} />
      <input
        name="semester"
        type="number"
        min={1}
        max={10}
        placeholder="Semester"
        aria-label="Semester"
        className={fieldClass}
      />
      <input
        name="storageKey"
        required
        placeholder="Storage key (college/…/file.pdf)"
        aria-label="Storage key"
        className={cx(fieldClass, "sm:col-span-2")}
      />
      <input
        name="description"
        placeholder="Short description"
        aria-label="Description"
        className={cx(fieldClass, "sm:col-span-2")}
      />
      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-ink px-3 text-[12.5px] font-semibold text-white transition hover:bg-ink-soft disabled:opacity-60 sm:col-span-2"
      >
        <Icon name="upload" className="h-3.5 w-3.5" /> {pending ? "Saving…" : "Add resource"}
      </button>
      {error ? (
        <p className="text-[11px] font-medium text-[#b42318] sm:col-span-2">{error}</p>
      ) : null}
    </form>
  );
}
