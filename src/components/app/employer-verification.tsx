"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Icon } from "@/components/app/icons";
import { Badge } from "@/components/app/ui";
import { patchJson, RequestError } from "@/lib/client/api";

export type EmployerItem = {
  id: string;
  name: string;
  industry: string | null;
  location: string | null;
  verified: boolean;
  openRoles: number;
  totalRoles: number;
};

/**
 * Verification is a staff decision. Students only see the tick once a member
 * of the placement cell has checked the employer.
 */
export function EmployerVerificationList({
  rows,
  canManage,
}: {
  rows: EmployerItem[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [items, setItems] = useState(rows);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function toggle(item: EmployerItem) {
    setBusyId(item.id);
    setError(null);
    try {
      await patchJson(`/api/v1/college/companies/${item.id}`, { verified: !item.verified });
      setItems((current) =>
        current.map((row) => (row.id === item.id ? { ...row, verified: !item.verified } : row)),
      );
      router.refresh();
    } catch (cause) {
      setError(cause instanceof RequestError ? cause.message : "Could not update the employer.");
    } finally {
      setBusyId(null);
    }
  }

  if (items.length === 0) {
    return (
      <p className="mt-3 text-[11.5px] leading-relaxed text-slate-ink">
        No employers yet. An employer appears here after you publish its first drive.
      </p>
    );
  }

  return (
    <div className="mt-3">
      <ul className="space-y-2">
        {items.map((item) => (
          <li
            key={item.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line-soft px-3 py-2"
          >
            <div className="min-w-0">
              <p className="truncate text-[12.5px] font-semibold text-ink">{item.name}</p>
              <p className="text-[10.5px] text-slate-ink">
                {[item.industry, item.location, `${item.totalRoles} role${item.totalRoles === 1 ? "" : "s"}`]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {item.verified ? <Badge tone="green">Verified</Badge> : <Badge tone="amber">Not verified</Badge>}
              {canManage ? (
                <button
                  type="button"
                  onClick={() => toggle(item)}
                  disabled={busyId === item.id}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-line px-2.5 text-[11px] font-semibold text-ink transition hover:bg-mist disabled:opacity-60"
                >
                  <Icon name={item.verified ? "x" : "check"} className="h-3 w-3" />
                  {busyId === item.id ? "Saving…" : item.verified ? "Remove tick" : "Verify"}
                </button>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[10.5px] leading-relaxed text-muted">
        Verify only after you confirm the employer and the contact. The tick appears on every role
        and company page for your students.
      </p>
      {error ? <p className="mt-1 text-[11px] font-medium text-[#b42318]">{error}</p> : null}
    </div>
  );
}
