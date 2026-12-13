"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { RequestError, deleteJson, patchJson, postJson } from "@/lib/client/api";

export function AnnouncementComposer() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState<"draft" | "publish" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function submit(publish: boolean) {
    setBusy(publish ? "publish" : "draft");
    setError(null);
    setDone(null);
    try {
      await postJson("/api/v1/college/announcements", { title: title.trim(), body: body.trim(), publish });
      setTitle("");
      setBody("");
      setDone(publish ? "Announcement published." : "Draft saved.");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof RequestError ? caught.message : "Could not save the announcement.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-2.5">
      {error ? <Alert tone="error">{error}</Alert> : null}
      {done ? <Alert tone="success">{done}</Alert> : null}
      <input
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        maxLength={140}
        placeholder="Title"
        className="h-9 w-full rounded-lg border border-line bg-white px-2.5 text-[12px] text-ink outline-none focus:border-teal"
      />
      <textarea
        value={body}
        onChange={(event) => setBody(event.target.value)}
        rows={4}
        maxLength={4000}
        placeholder="Write the announcement students should see."
        className="w-full rounded-lg border border-line bg-white px-2.5 py-2 text-[12px] text-ink outline-none focus:border-teal"
      />
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          disabled={busy !== null || title.trim().length < 3 || body.trim().length < 5}
          onClick={() => submit(false)}
          variant="secondary"
          className="h-9 w-auto px-3 text-[12px]"
        >
          {busy === "draft" ? "Saving…" : "Save draft"}
        </Button>
        <Button
          type="button"
          disabled={busy !== null || title.trim().length < 3 || body.trim().length < 5}
          onClick={() => submit(true)}
          className="h-9 w-auto px-3 text-[12px]"
        >
          {busy === "publish" ? "Publishing…" : "Publish"}
        </Button>
      </div>
    </div>
  );
}

export function AnnouncementRowActions({
  id,
  published,
}: {
  id: string;
  published: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    setBusy(true);
    setError(null);
    try {
      await patchJson(`/api/v1/college/announcements/${id}`, { published: !published });
      router.refresh();
    } catch (caught) {
      setError(caught instanceof RequestError ? caught.message : "Could not update.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!window.confirm("Delete this announcement?")) return;
    setBusy(true);
    setError(null);
    try {
      await deleteJson(`/api/v1/college/announcements/${id}`);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof RequestError ? caught.message : "Could not delete.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex flex-col items-end gap-1">
      <span className="flex gap-1.5">
        <button
          type="button"
          onClick={toggle}
          disabled={busy}
          className="rounded-lg border border-line px-2 py-1 text-[10.5px] font-semibold text-slate-ink hover:text-teal-deep disabled:opacity-50"
        >
          {published ? "Hide" : "Publish"}
        </button>
        <button
          type="button"
          onClick={remove}
          disabled={busy}
          className="rounded-lg border border-line px-2 py-1 text-[10.5px] font-semibold text-slate-ink hover:text-danger disabled:opacity-50"
        >
          Delete
        </button>
      </span>
      {error ? <span className="text-[10px] text-danger">{error}</span> : null}
    </span>
  );
}
