import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader, SectionHeading } from "@/components/app/app-shell";
import { EndMeetingButton } from "@/components/app/end-meeting-button";
import { Icon } from "@/components/app/icons";
import { JoinByCodeForm, NewMeetingForm } from "@/components/app/meeting-launcher";
import { Badge, EmptyState, Panel, StatusPill } from "@/components/app/ui";
import { listMeetings, type MeetingSession } from "@/lib/meetings/room";
import { getViewer } from "@/lib/viewer";

export const metadata: Metadata = { title: "Meet" };
export const dynamic = "force-dynamic";

function when(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    day: "numeric",
    month: "short",
  });
}

export default async function MeetPage() {
  const viewer = await getViewer();
  const collegeId = viewer.context.college?.id;

  const session: MeetingSession = {
    userId: viewer.context.user.id,
    collegeId: collegeId ?? "",
    displayName: viewer.name,
    role: viewer.context.user.role,
    isStaff: viewer.isStaff,
  };

  const meetings = collegeId ? await listMeetings(session) : [];

  return (
    <>
      <PageHeader
        eyebrow="Campus"
        title="Meet"
        description="Start a video room and share the link — calls connect directly between browsers."
        initials={viewer.initials}
      />

      <section className="mt-6 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Panel padded={false}>
          <div className="px-5 pt-4">
            <SectionHeading
              title="Recent rooms"
              description="Rooms from your college in the last 12 hours"
              className="mb-0"
            />
          </div>

          <div className="mt-3">
            {meetings.length === 0 ? (
              <div className="px-5 pb-5">
                <EmptyState
                  icon="video"
                  title="No rooms yet"
                  description="Start one on the right, then share its link with your class or team."
                />
              </div>
            ) : (
              <ul className="divide-y divide-line-soft">
                {meetings.map((meeting) => (
                  <li key={meeting.id} className="flex items-center gap-3 px-5 py-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-tint text-teal-deep">
                      <Icon name="video" className="h-4.5 w-4.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-semibold text-ink">{meeting.title}</p>
                      <p className="text-[11.5px] text-slate-ink">
                        {meeting.hostName} · {when(meeting.createdAt)}
                      </p>
                    </div>
                    <div className="hidden items-center gap-2 sm:flex">
                      {meeting.participants > 0 ? (
                        <Badge tone="grey">{meeting.participants} live</Badge>
                      ) : null}
                      <StatusPill
                        status={
                          meeting.status === "LIVE"
                            ? "Active"
                            : meeting.status === "ENDED"
                              ? "Ended"
                              : "Draft"
                        }
                      />
                    </div>
                    {meeting.status !== "ENDED" && (meeting.isHost || viewer.isStaff) ? (
                      <EndMeetingButton code={meeting.code} title={meeting.title} />
                    ) : null}
                    <Link
                      href={`/meet/${meeting.code}`}
                      className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-ink px-2.5 text-[11.5px] font-semibold text-white transition hover:bg-ink-soft"
                    >
                      {meeting.isHost ? "Rejoin" : "Join"}
                      <Icon name="chevronRight" className="h-3.5 w-3.5" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Panel>

        <div className="space-y-4">
          <Panel>
            <SectionHeading
              title="New meeting"
              description="A room opens straight away"
              className="mb-3"
            />
            <NewMeetingForm />
          </Panel>

          <Panel>
            <JoinByCodeForm />
          </Panel>

          <Panel className="bg-mist/60">
            <p className="text-[11.5px] leading-relaxed text-slate-ink">
              Rooms are limited to your college. Video and audio travel peer to peer; the server
              only carries call setup.
            </p>
          </Panel>
        </div>
      </section>
    </>
  );
}
