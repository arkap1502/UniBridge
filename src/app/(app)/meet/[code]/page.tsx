import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/app/app-shell";
import { MeetingRoom } from "@/components/app/meeting-room";
import { ActionLink } from "@/components/app/ui";
import { getRoom, type MeetingSession } from "@/lib/meetings/room";
import { getViewer } from "@/lib/viewer";

export const metadata: Metadata = { title: "Meeting" };
export const dynamic = "force-dynamic";

export default async function MeetingPage({ params }: { params: Promise<{ code: string }> }) {
  const viewer = await getViewer();
  const { code } = await params;
  const collegeId = viewer.context.college?.id;

  if (!collegeId) notFound();

  const session: MeetingSession = {
    userId: viewer.context.user.id,
    collegeId,
    displayName: viewer.name,
    role: viewer.context.user.role,
    isStaff: viewer.isStaff,
  };

  const room = await getRoom(code, session).catch(() => null);
  if (!room) notFound();

  return (
    <>
      <PageHeader
        eyebrow="Meet"
        title={room.title}
        description={`Room ${room.code} · started by ${room.hostName}${room.isHost ? " (you)" : ""}`}
        initials={viewer.initials}
        actions={
          <ActionLink href="/meet" icon="chevronRight">
            All meetings
          </ActionLink>
        }
      />

      <section className="mt-6">
        <MeetingRoom
          code={room.code}
          title={room.title}
          selfId={session.userId}
          selfName={room.displayName}
        />
      </section>
    </>
  );
}
