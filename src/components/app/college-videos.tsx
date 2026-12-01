"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Icon } from "@/components/app/icons";
import { deleteJson, patchJson, postJson, RequestError } from "@/lib/client/api";
import { cx } from "@/lib/cx";

const fieldClass =
  "h-9 w-full rounded-lg border border-line bg-white px-3 text-[12.5px] text-ink outline-none transition placeholder:text-muted focus:border-teal focus:ring-4 focus:ring-teal/15";

const labelClass = "text-[11px] font-semibold text-ink";

function InlineError({ error }: { error: string | null }) {
  if (!error) return null;
  return <p className="mt-1 text-[11px] font-medium text-[#b42318]">{error}</p>;
}

type CourseOption = { id: string; title: string };

export function UploadVideoForm({ courses }: { courses: CourseOption[] }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [newCourse, setNewCourse] = useState(courses.length === 0);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const minutes = String(form.get("minutes") ?? "").trim();

    setPending(true);
    setError(null);
    setDone(false);
    try {
      await postJson("/api/v1/college/videos", {
        title: String(form.get("title") ?? "").trim(),
        courseId: newCourse ? undefined : String(form.get("courseId") ?? "") || undefined,
        courseTitle: newCourse ? String(form.get("courseTitle") ?? "").trim() : undefined,
        department: newCourse
          ? String(form.get("department") ?? "").trim() || undefined
          : undefined,
        tag: newCourse ? String(form.get("tag") ?? "").trim() || undefined : undefined,
        durationSec: minutes ? Math.round(Number(minutes) * 60) : undefined,
      });
      event.currentTarget.reset();
      setDone(true);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof RequestError ? cause.message : "Could not add the video.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-3 space-y-2.5">
      <div>
        <label htmlFor="video-title" className={labelClass}>
          Lesson title
        </label>
        <input
          id="video-title"
          name="title"
          required
          minLength={3}
          placeholder="e.g. Joins in real reports"
          className={cx(fieldClass, "mt-1")}
        />
      </div>

      <div>
        <label htmlFor="video-course" className={labelClass}>
          Course
        </label>
        {newCourse ? (
          <div className="mt-1 space-y-2">
            <input
              name="courseTitle"
              required
              placeholder="New course title"
              aria-label="New course title"
              className={fieldClass}
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                name="department"
                placeholder="Department"
                aria-label="Department"
                className={fieldClass}
              />
              <input name="tag" placeholder="Tag (SQL)" aria-label="Tag" className={fieldClass} />
            </div>
            {courses.length > 0 ? (
              <button
                type="button"
                onClick={() => setNewCourse(false)}
                className="text-[11px] font-semibold text-teal-deep hover:underline"
              >
                Use an existing course instead
              </button>
            ) : null}
          </div>
        ) : (
          <div className="mt-1 space-y-1.5">
            <select id="video-course" name="courseId" required className={fieldClass}>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.title}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setNewCourse(true)}
              className="text-[11px] font-semibold text-teal-deep hover:underline"
            >
              Start a new course
            </button>
          </div>
        )}
      </div>

      <div>
        <label htmlFor="video-minutes" className={labelClass}>
          Duration (minutes, optional)
        </label>
        <input
          id="video-minutes"
          name="minutes"
          type="number"
          min={1}
          max={1440}
          step={1}
          placeholder="24"
          className={cx(fieldClass, "mt-1")}
        />
      </div>

      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-teal text-[12.5px] font-semibold text-white transition hover:bg-teal-deep disabled:opacity-60"
      >
        <Icon name="upload" className="h-3.5 w-3.5" /> {pending ? "Saving…" : "Add video"}
      </button>
      {done ? (
        <p className="text-[11px] font-medium text-teal-deep">
          Added. It is queued for scanning before students can watch it.
        </p>
      ) : null}
      <InlineError error={error} />
    </form>
  );
}

export function VideoCardActions({
  videoId,
  title,
  durationSec,
  canManage,
}: {
  videoId: string;
  title: string;
  durationSec: number | null;
  canManage: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!canManage) return null;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const minutes = String(form.get("minutes") ?? "").trim();
    setPending(true);
    setError(null);
    try {
      await patchJson(`/api/v1/college/videos/${videoId}`, {
        title: String(form.get("title") ?? "").trim(),
        ...(minutes ? { durationSec: Math.round(Number(minutes) * 60) } : {}),
      });
      setEditing(false);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof RequestError ? cause.message : "Could not save the video.");
    } finally {
      setPending(false);
    }
  }

  async function remove() {
    setPending(true);
    setError(null);
    try {
      await deleteJson(`/api/v1/college/videos/${videoId}`);
      setConfirming(false);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof RequestError ? cause.message : "Could not delete the video.");
    } finally {
      setPending(false);
    }
  }

  if (editing) {
    return (
      <form onSubmit={save} className="mt-2.5 space-y-2 border-t border-line-soft pt-2.5">
        <input
          name="title"
          defaultValue={title}
          required
          minLength={3}
          aria-label="Video title"
          className={fieldClass}
        />
        <div className="flex gap-1.5">
          <input
            name="minutes"
            type="number"
            min={1}
            max={1440}
            defaultValue={durationSec ? Math.round(durationSec / 60) : undefined}
            aria-label="Duration in minutes"
            className={fieldClass}
          />
          <button
            type="submit"
            disabled={pending}
            className="inline-flex h-9 shrink-0 items-center rounded-lg bg-teal px-3 text-[11.5px] font-semibold text-white transition hover:bg-teal-deep disabled:opacity-60"
          >
            {pending ? "Saving…" : "Save"}
          </button>
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="inline-flex h-9 shrink-0 items-center rounded-lg border border-line px-3 text-[11.5px] font-semibold text-ink hover:bg-mist"
          >
            Cancel
          </button>
        </div>
        <InlineError error={error} />
      </form>
    );
  }

  return (
    <div>
      <div className="flex items-center gap-1">
        {confirming ? (
          <>
            <button
              type="button"
              onClick={remove}
              disabled={pending}
              className="inline-flex h-7 items-center rounded-md bg-[#b42318] px-2 text-[10.5px] font-semibold text-white transition hover:bg-[#8f1c13] disabled:opacity-60"
            >
              {pending ? "Deleting…" : "Confirm delete"}
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className="inline-flex h-7 items-center rounded-md border border-line px-2 text-[10.5px] font-semibold text-ink hover:bg-mist"
            >
              Cancel
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setEditing(true)}
              aria-label={`Edit ${title}`}
              className="flex h-7 w-7 items-center justify-center rounded-md border border-line text-slate-ink transition hover:bg-mist"
            >
              <Icon name="edit" className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => setConfirming(true)}
              aria-label={`Delete ${title}`}
              className="flex h-7 w-7 items-center justify-center rounded-md border border-line text-slate-ink transition hover:border-danger/40 hover:text-danger"
            >
              <Icon name="trash" className="h-3 w-3" />
            </button>
          </>
        )}
      </div>
      <InlineError error={error} />
    </div>
  );
}
