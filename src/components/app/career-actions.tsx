"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Icon } from "@/components/app/icons";
import { postJson, putJson, RequestError } from "@/lib/client/api";

/** Sets the role as the student's target. Existing targets are replaced. */
export function SetTargetButton({
  slug,
  isTarget,
  variant = "quiet",
}: {
  slug: string;
  isTarget: boolean;
  variant?: "quiet" | "primary";
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [target, setTarget] = useState(isTarget);

  async function choose() {
    setPending(true);
    setError(null);
    try {
      await putJson("/api/v1/student/career/profile", { targetRoleIds: [slug] });
      setTarget(true);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof RequestError ? cause.message : "Could not save the target.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={choose}
        disabled={pending || target}
        className={
          variant === "primary"
            ? "inline-flex h-9 items-center gap-1.5 rounded-lg bg-teal px-3.5 text-[12px] font-semibold text-white transition hover:bg-teal-deep disabled:opacity-60"
            : "inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 text-[11.5px] font-semibold text-ink transition hover:bg-mist disabled:opacity-60"
        }
      >
        <Icon name={target ? "check" : "target"} className="h-3.5 w-3.5" />
        {pending ? "Saving…" : target ? "Your target" : "Set as target"}
      </button>
      {error ? <p className="text-[10.5px] font-medium text-[#b42318]">{error}</p> : null}
    </div>
  );
}

/** Creates a new roadmap version and opens the roadmap screen. */
export function GenerateRoadmapButton({
  slug,
  hasRoadmap,
  label,
}: {
  slug: string;
  hasRoadmap: boolean;
  label?: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function generate() {
    setPending(true);
    setError(null);
    try {
      await postJson("/api/v1/student/career/roadmap", { roleSlug: slug });
      router.push("/career/roadmap");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof RequestError ? cause.message : "Could not build the roadmap.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={generate}
        disabled={pending}
        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-ink px-3.5 text-[12px] font-semibold text-white transition hover:bg-ink-soft disabled:opacity-60"
      >
        <Icon name="sparkles" className="h-3.5 w-3.5" />
        {pending ? "Building…" : (label ?? (hasRoadmap ? "Regenerate roadmap" : "Build my roadmap"))}
      </button>
      {error ? <p className="mt-1 text-[11px] font-medium text-[#b42318]">{error}</p> : null}
    </div>
  );
}
