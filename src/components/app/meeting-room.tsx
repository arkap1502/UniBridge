"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { Icon, type IconName } from "@/components/app/icons";
import { getJson, postJson, RequestError } from "@/lib/client/api";
import { cx } from "@/lib/cx";

type Participant = {
  userId: string;
  displayName: string;
  role: string;
  isSelf: boolean;
};

type Signal = { seq: number; fromId: string; kind: string; payload: unknown };

type SessionPayload = { participants: Participant[]; signals: Signal[]; cursor: number };

type Peer = {
  pc: RTCPeerConnection;
  /** Candidates that arrive before the remote description is applied. */
  pending: RTCIceCandidateInit[];
};

type Phase = "starting" | "live" | "blocked" | "ended";

const POLL_MS = 1200;

const ICE_SERVERS: RTCIceServer[] = [{ urls: "stun:stun.l.google.com:19302" }];

function VideoTile({
  stream,
  label,
  muted,
  isSelf,
}: {
  stream: MediaStream | null;
  label: string;
  muted?: boolean;
  isSelf?: boolean;
}) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    element.srcObject = stream;
    if (stream) void element.play().catch(() => {});
    return () => {
      element.srcObject = null;
    };
  }, [stream]);

  return (
    <div className="relative aspect-video overflow-hidden rounded-2xl bg-ink">
      <video
        ref={ref}
        autoPlay
        playsInline
        muted={muted}
        className={cx("h-full w-full object-cover", isSelf && "scale-x-[-1]")}
      />
      <span className="absolute bottom-2 left-2 inline-flex items-center gap-1.5 rounded-md bg-black/55 px-2 py-0.5 text-[11px] font-semibold text-white backdrop-blur">
        {label}
        {isSelf ? " (you)" : ""}
      </span>
    </div>
  );
}

function ControlButton({
  label,
  icon,
  onClick,
  active,
  danger,
  disabled,
}: {
  label: string;
  icon: IconName;
  onClick: () => void;
  active?: boolean;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={cx(
        "inline-flex h-11 w-11 items-center justify-center rounded-full transition disabled:opacity-40",
        danger
          ? "bg-danger text-white hover:brightness-95"
          : active
            ? "bg-white/15 text-white hover:bg-white/25"
            : "bg-white text-ink hover:bg-mist",
      )}
    >
      <Icon name={icon} className="h-5 w-5" />
    </button>
  );
}

export function MeetingRoom({
  code,
  title,
  selfId,
  selfName,
}: {
  code: string;
  title: string;
  selfId: string;
  selfName: string;
}) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("starting");
  const [error, setError] = useState<string | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [copied, setCopied] = useState(false);

  const localRef = useRef<MediaStream | null>(null);
  const peersRef = useRef(new Map<string, Peer>());
  const cursorRef = useRef(0);

  const signalPeer = useCallback(
    async (toId: string, kind: "OFFER" | "ANSWER" | "CANDIDATE", payload: unknown) => {
      try {
        await postJson(`/api/v1/meetings/${code}/signals`, { toId, kind, payload });
      } catch {
        // The peer may have left mid-negotiation; the next poll reconciles.
      }
    },
    [code],
  );

  const ensurePeer = useCallback(
    async (peerId: string, initiator: boolean): Promise<Peer> => {
      const existing = peersRef.current.get(peerId);
      if (existing) return existing;

      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      const peer: Peer = { pc, pending: [] };
      peersRef.current.set(peerId, peer);

      const local = localRef.current;
      if (local) for (const track of local.getTracks()) pc.addTrack(track, local);

      pc.onicecandidate = (event) => {
        if (event.candidate) void signalPeer(peerId, "CANDIDATE", event.candidate.toJSON());
      };
      pc.ontrack = (event) => {
        const stream = event.streams[0] ?? new MediaStream([event.track]);
        setRemoteStreams((prev) => ({ ...prev, [peerId]: stream }));
      };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "failed") void pc.restartIce();
      };

      // Only one side offers, chosen by user id, so the two never collide.
      if (initiator) {
        try {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          await signalPeer(peerId, "OFFER", { type: offer.type, sdp: offer.sdp });
        } catch {
          // Renegotiation is retried by the next poll.
        }
      }

      return peer;
    },
    [signalPeer],
  );

  const applySignal = useCallback(
    async (signal: Signal) => {
      const peer = peersRef.current.get(signal.fromId) ?? (await ensurePeer(signal.fromId, false));
      const { pc } = peer;

      try {
        if (signal.kind === "OFFER") {
          await pc.setRemoteDescription(signal.payload as RTCSessionDescriptionInit);
          for (const candidate of peer.pending.splice(0)) {
            await pc.addIceCandidate(candidate).catch(() => {});
          }
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          await signalPeer(signal.fromId, "ANSWER", { type: answer.type, sdp: answer.sdp });
        } else if (signal.kind === "ANSWER") {
          if (pc.signalingState !== "have-local-offer") return;
          await pc.setRemoteDescription(signal.payload as RTCSessionDescriptionInit);
          for (const candidate of peer.pending.splice(0)) {
            await pc.addIceCandidate(candidate).catch(() => {});
          }
        } else if (signal.kind === "CANDIDATE") {
          const candidate = signal.payload as RTCIceCandidateInit;
          if (pc.remoteDescription) {
            await pc.addIceCandidate(candidate).catch(() => {});
          } else {
            peer.pending.push(candidate);
          }
        }
      } catch {
        // A malformed or late signal is not fatal: presence polling continues.
      }
    },
    [ensurePeer, signalPeer],
  );

  const start = useCallback(
    async (withVideo: boolean) => {
      setPhase("starting");
      setError(null);

      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error("This browser cannot open the camera or microphone.");
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true },
          video: withVideo ? { width: { ideal: 1280 }, height: { ideal: 720 } } : false,
        });

        localRef.current = stream;
        setLocalStream(stream);
        setCamOn(withVideo && stream.getVideoTracks().length > 0);
        setMicOn(true);

        await postJson(`/api/v1/meetings/${code}/join`);
        setPhase("live");
      } catch (cause) {
        localRef.current?.getTracks().forEach((track) => track.stop());
        localRef.current = null;
        setLocalStream(null);

        const denied =
          cause instanceof DOMException &&
          (cause.name === "NotAllowedError" || cause.name === "SecurityError");
        setError(
          denied
            ? "Camera or microphone access is blocked. Allow it for this site, then try again."
            : cause instanceof RequestError
              ? cause.message
              : cause instanceof Error
                ? cause.message
                : "Could not start the call.",
        );
        setPhase("blocked");
      }
    },
    [code],
  );

  const hangUp = useCallback(
    (redirect: boolean) => {
      localRef.current?.getTracks().forEach((track) => track.stop());
      localRef.current = null;
      setLocalStream(null);
      for (const peer of peersRef.current.values()) peer.pc.close();
      peersRef.current.clear();
      setRemoteStreams({});
      void postJson(`/api/v1/meetings/${code}/leave`).catch(() => {});
      if (redirect) router.push("/meet");
    },
    [code, router],
  );

  useEffect(() => {
    void start(true);
  }, [start]);

  /* Presence and signalling poll: one request per tick while in the room. */
  useEffect(() => {
    if (phase !== "live") return;

    let active = true;
    let timer: ReturnType<typeof setTimeout>;

    const tick = async () => {
      try {
        const data = await getJson<SessionPayload>(
          `/api/v1/meetings/${code}/session?since=${cursorRef.current}`,
        );
        if (!active) return;

        cursorRef.current = data.cursor;
        setParticipants(data.participants);

        const present = new Set(data.participants.map((person) => person.userId));

        for (const person of data.participants) {
          if (person.isSelf || peersRef.current.has(person.userId)) continue;
          await ensurePeer(person.userId, selfId < person.userId);
        }

        for (const [peerId, peer] of [...peersRef.current]) {
          if (present.has(peerId)) continue;
          peer.pc.close();
          peersRef.current.delete(peerId);
          setRemoteStreams((prev) => {
            const next = { ...prev };
            delete next[peerId];
            return next;
          });
        }

        for (const signal of data.signals) await applySignal(signal);
      } catch (cause) {
        if (cause instanceof RequestError && (cause.status === 404 || cause.status === 403)) {
          setPhase("ended");
          return;
        }
      }

      if (active) timer = setTimeout(tick, POLL_MS);
    };

    void tick();

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [applySignal, code, ensurePeer, phase, selfId]);

  /* Always release devices when the page is left, even without pressing Leave. */
  useEffect(
    () => () => {
      localRef.current?.getTracks().forEach((track) => track.stop());
      for (const peer of peersRef.current.values()) peer.pc.close();
      peersRef.current.clear();
    },
    [],
  );

  const toggleMic = () => {
    const next = !micOn;
    localRef.current?.getAudioTracks().forEach((track) => {
      track.enabled = next;
    });
    setMicOn(next);
  };

  const toggleCam = () => {
    const tracks = localRef.current?.getVideoTracks() ?? [];
    if (tracks.length === 0) return;
    const next = !camOn;
    tracks.forEach((track) => {
      track.enabled = next;
    });
    setCamOn(next);
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Could not copy the link. Copy it from the address bar instead.");
    }
  };

  const others = participants.filter((person) => !person.isSelf);
  const tiles = participants.filter((person) => !person.isSelf && remoteStreams[person.userId]);

  if (phase === "blocked" || phase === "ended") {
    return (
      <div className="app-card mx-auto max-w-[520px] p-6 text-center">
        <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-amber-tint text-[#b45309]">
          <Icon name="alert" />
        </span>
        <h2 className="mt-3 text-[16px] font-bold text-ink">
          {phase === "ended" ? "This meeting is no longer available" : "The call could not start"}
        </h2>
        <p className="mt-1.5 text-[12.5px] leading-relaxed text-slate-ink">
          {phase === "ended" ? "It may have ended or been removed by the host." : error}
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {phase === "blocked" ? (
            <>
              <button
                type="button"
                onClick={() => void start(true)}
                className="inline-flex h-9 items-center rounded-lg bg-teal px-3.5 text-[12.5px] font-semibold text-white hover:bg-teal-deep"
              >
                Try again
              </button>
              <button
                type="button"
                onClick={() => void start(false)}
                className="inline-flex h-9 items-center rounded-lg border border-line bg-white px-3.5 text-[12.5px] font-semibold text-ink hover:bg-mist"
              >
                Join without camera
              </button>
            </>
          ) : null}
          <button
            type="button"
            onClick={() => router.push("/meet")}
            className="inline-flex h-9 items-center rounded-lg border border-line bg-white px-3.5 text-[12.5px] font-semibold text-ink hover:bg-mist"
          >
            Back to meetings
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="app-card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-soft px-4 py-3">
        <div className="min-w-0">
          <p className="truncate text-[14px] font-bold text-ink">{title}</p>
          <p className="text-[11.5px] text-slate-ink">
            Room {code} · {participants.length} in the call
            {others.length === 0 ? " · waiting for others" : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void copyLink()}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 text-[11.5px] font-semibold text-ink transition hover:bg-mist"
        >
          <Icon name={copied ? "check" : "arrowUpRight"} className="h-3.5 w-3.5" />
          {copied ? "Link copied" : "Copy invite link"}
        </button>
      </div>

      <div className="bg-ink p-3 sm:p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <VideoTile
            stream={localStream}
            label={selfName}
            muted
            isSelf
          />
          {tiles.map((person) => (
            <VideoTile
              key={person.userId}
              stream={remoteStreams[person.userId] ?? null}
              label={person.displayName}
            />
          ))}
        </div>

        {others.length > 0 && tiles.length === 0 ? (
          <p className="mt-3 text-center text-[11.5px] text-white/60">Connecting to the others…</p>
        ) : null}

        {others.length === 0 ? (
          <div className="mt-3 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-center">
            <p className="text-[12.5px] font-semibold text-white">You&apos;re the only one here</p>
            <p className="mt-0.5 text-[11.5px] text-white/55">
              Share the invite link and your classmates or staff can join this room.
            </p>
          </div>
        ) : null}

        <div className="mt-4 flex items-center justify-center gap-2.5">
          <ControlButton
            label={micOn ? "Mute microphone" : "Unmute microphone"}
            icon={micOn ? "mic" : "micOff"}
            active={micOn}
            onClick={toggleMic}
          />
          <ControlButton
            label={camOn ? "Turn camera off" : "Turn camera on"}
            icon={camOn ? "video" : "videoOff"}
            active={camOn}
            onClick={toggleCam}
            disabled={!localStream?.getVideoTracks().length}
          />
          <ControlButton label="Leave meeting" icon="logout" onClick={() => hangUp(true)} danger />
        </div>
      </div>
    </div>
  );
}
