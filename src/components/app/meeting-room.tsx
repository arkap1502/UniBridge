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

type DeviceKind = "audio" | "video";

type Peer = {
  pc: RTCPeerConnection;
  /** Candidates that arrive before the remote description is applied. */
  pending: RTCIceCandidateInit[];
  /** One sender per medium so a device can be switched on mid-call. */
  senders: Partial<Record<DeviceKind, RTCRtpSender>>;
};

type Phase = "lobby" | "live" | "ended";

const POLL_MS = 1200;

const ICE_SERVERS: RTCIceServer[] = [{ urls: "stun:stun.l.google.com:19302" }];

type PermissionSnapshot = {
  camera: PermissionState | "unknown";
  microphone: PermissionState | "unknown";
  embedded: boolean;
  host: string;
};

/** Device failures worth retrying without the failed medium. */
function isDeviceError(cause: unknown): cause is DOMException {
  return (
    cause instanceof DOMException &&
    [
      "NotAllowedError",
      "PermissionDeniedError",
      "SecurityError",
      "NotFoundError",
      "DevicesNotFoundError",
      "NotReadableError",
      "TrackStartError",
      "OverconstrainedError",
      "ConstraintNotSatisfiedError",
    ].includes(cause.name)
  );
}

async function permissionState(name: "camera" | "microphone"): Promise<PermissionState | "unknown"> {
  try {
    const descriptor = { name } as unknown as PermissionDescriptor;
    const status = await navigator.permissions.query(descriptor);
    return status.state;
  } catch {
    return "unknown";
  }
}

/** The room is gone or was ended by its host. */
function isEndedError(cause: unknown): boolean {
  return (
    cause instanceof RequestError &&
    (cause.status === 404 || cause.status === 403 || cause.code === "MEETING_ENDED")
  );
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("");
}

/** Turns a getUserMedia failure into something a student can act on. */
function mediaErrorMessage(cause: unknown): string {
  if (cause instanceof RequestError) return cause.message;

  if (typeof DOMException !== "undefined" && cause instanceof DOMException) {
    switch (cause.name) {
      case "NotAllowedError":
      case "PermissionDeniedError":
      case "SecurityError":
        return "Camera and microphone access is blocked for this site. Allow it from the blocked icon in the address bar, then press Join now again — or join without them.";
      case "NotFoundError":
      case "DevicesNotFoundError":
        return "No camera or microphone was found on this device. You can still join and listen to everyone.";
      case "NotReadableError":
      case "TrackStartError":
        return "The camera or microphone is being used by another app. Close it, then press Join now again.";
      case "OverconstrainedError":
      case "ConstraintNotSatisfiedError":
        return "This camera cannot provide the requested video quality. Try again, or join with the camera off.";
      default:
        return `The camera or microphone could not be opened (${cause.name}). You can still join and listen.`;
    }
  }

  return cause instanceof Error && cause.message
    ? cause.message
    : "The camera or microphone could not be opened. You can still join and listen.";
}

function VideoTile({
  stream,
  label,
  muted,
  isSelf,
}: {
  stream: MediaStream;
  label: string;
  muted?: boolean;
  isSelf?: boolean;
}) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    element.srcObject = stream;
    void element.play().catch(() => {});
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

function PlaceholderTile({ label, note }: { label: string; note: string }) {
  return (
          <div className="relative flex aspect-video items-center justify-center overflow-hidden rounded-2xl bg-ink">
      <div className="px-4 text-center">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-white/12 text-[17px] font-bold text-white">
          {initialsOf(label) || "?"}
        </span>
        <p className="mt-2 text-[11.5px] text-white/60">{note}</p>
      </div>
      <span className="absolute bottom-2 left-2 inline-flex items-center gap-1.5 rounded-md bg-black/55 px-2 py-0.5 text-[11px] font-semibold text-white backdrop-blur">
        {label}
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

function DeviceToggle({
  label,
  icon,
  on,
  onToggle,
}: {
  label: string;
  icon: IconName;
  on: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={on}
      className={cx(
        "inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-[12.5px] font-semibold transition",
        on
          ? "border-teal/40 bg-teal-tint text-teal-deep"
          : "border-line bg-white text-slate-ink hover:bg-mist",
      )}
    >
      <Icon name={icon} className="h-4 w-4" />
      {label}
      <span className="text-[11px] font-medium opacity-70">{on ? "On" : "Off"}</span>
    </button>
  );
}

/** Notification bar that reports device permission and asks for it. */
function PermissionBar({
  state,
  busy,
  onAllow,
  onRecheck,
}: {
  state: PermissionSnapshot;
  busy: boolean;
  onAllow: () => void;
  onRecheck: () => void;
}) {
  const blocked = state.camera === "denied" || state.microphone === "denied";
  const ready = !blocked && state.camera === "granted" && state.microphone === "granted";

  const title = blocked
    ? state.embedded
      ? "Camera and microphone are blocked in this preview"
      : "Camera and microphone are blocked"
    : ready
      ? "Camera and microphone are ready"
      : "Allow camera and microphone";

  const body = blocked
    ? state.embedded
      ? `Preview panels cannot open the camera or microphone. Open UniBridge in Chrome or Edge at ${state.host} and allow the prompt when it appears.`
      : `This browser will not ask again. Allow it from the blocked icon in the address bar at ${state.host}, then press Check again — or open ${state.host} in Chrome or Edge, where the prompt appears normally.`
    : ready
      ? `This site is allowed to use them. Press Join now to enter the room with them on.`
      : "Your browser asks for them when you press Allow access. You can also skip this and join without them.";

  return (
    <div
      role={blocked ? "alert" : "status"}
      className={cx(
        "flex flex-wrap items-start gap-3 rounded-xl border px-3.5 py-3",
        blocked
          ? "border-[#f3d9a4] bg-amber-tint"
          : ready
            ? "border-teal/25 bg-teal-tint"
            : "border-line bg-white",
      )}
    >
      <span
        className={cx(
          "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white",
          blocked ? "bg-[#b45309]" : "bg-teal",
        )}
      >
        <Icon name={blocked ? "alert" : ready ? "check" : "video"} className="h-3.5 w-3.5" />
      </span>
      <div className="min-w-0 flex-1">
        <p
          className={cx(
            "text-[12.5px] font-semibold",
            blocked ? "text-[#92400e]" : ready ? "text-teal-deep" : "text-ink",
          )}
        >
          {title}
        </p>
        <p
          className={cx(
            "mt-0.5 text-[11.5px] leading-relaxed",
            blocked ? "text-[#92400e]/85" : ready ? "text-teal-deep/80" : "text-slate-ink",
          )}
        >
          {body}
        </p>
      </div>
      {blocked ? (
        <button
          type="button"
          onClick={onRecheck}
          className="inline-flex h-8 shrink-0 items-center rounded-lg border border-line bg-white px-3 text-[11.5px] font-semibold text-ink transition hover:bg-mist"
        >
          Check again
        </button>
      ) : ready ? null : (
        <button
          type="button"
          onClick={onAllow}
          disabled={busy}
          className="inline-flex h-8 shrink-0 items-center rounded-lg bg-teal px-3 text-[11.5px] font-semibold text-white transition hover:bg-teal-deep disabled:opacity-60"
        >
          {busy ? "Asking…" : "Allow access"}
        </button>
      )}
    </div>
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
  const [phase, setPhase] = useState<Phase>("lobby");
  const [notice, setNotice] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);
  const [acquiring, setAcquiring] = useState<DeviceKind | null>(null);
  const [permission, setPermission] = useState<PermissionSnapshot | null>(null);
  const [requesting, setRequesting] = useState(false);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [wantMic, setWantMic] = useState(true);
  const [wantCam, setWantCam] = useState(true);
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
      const peer: Peer = { pc, pending: [], senders: {} };
      peersRef.current.set(peerId, peer);

      // Always negotiate one audio and one video m-line, even for someone who
      // joined without devices: a sender can then be given a track later
      // without renegotiating, and the other side always has somewhere to send.
      const local = localRef.current;
      for (const kind of ["audio", "video"] as const) {
        const transceiver = pc.addTransceiver(kind, { direction: "sendrecv" });
        peer.senders[kind] = transceiver.sender;
        const track = local?.getTracks().find((item) => item.kind === kind);
        if (track) void transceiver.sender.replaceTrack(track);
      }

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
          if (pc.signalingState !== "stable") return;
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

  const join = useCallback(
    async (options: { mic: boolean; cam: boolean }) => {
      if (joining) return;
      setJoining(true);
      setNotice(null);

      let stream: MediaStream | null = null;
      let note: string | null = null;

      try {
        if (options.mic || options.cam) {
          if (!navigator.mediaDevices?.getUserMedia) {
            throw new Error(
              "This browser cannot open the camera or microphone here. Open UniBridge over https or on localhost, or join without them.",
            );
          }

          // A blocked device never prompts again and can leave the request
          // pending forever, so answer from the known permission state.
          const cameraDenied = permission?.camera === "denied";
          const microphoneDenied = permission?.microphone === "denied";
          const askMic = options.mic && !microphoneDenied;
          const askCam = options.cam && !cameraDenied;
          const skipped = [
            options.cam && cameraDenied ? "camera" : null,
            options.mic && microphoneDenied ? "microphone" : null,
          ].filter((item): item is string => item !== null);

          if (!askMic && !askCam) {
            throw new Error(
              `${capitalize(skipped.join(" and "))} access is blocked for this site, so the browser will not ask again. Allow it in the site settings, then press Join now — or join without them.`,
            );
          }

          try {
            stream = await navigator.mediaDevices.getUserMedia({ audio: askMic, video: askCam });
            if (skipped.length > 0) {
              const plural = skipped.length > 1;
              note = `The ${skipped.join(" and ")} ${plural ? "are" : "is"} blocked for this site, so you joined without ${plural ? "them" : "it"}. You can switch ${plural ? "them" : "it"} on from the call once ${plural ? "they are" : "it is"} allowed.`;
            }
          } catch (cause) {
            // A missing, busy or blocked camera must not cost the microphone.
            if (!askCam || !askMic || !isDeviceError(cause)) throw cause;
            try {
              stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
              note =
                "The camera could not be opened, so you joined with the microphone only. Use the camera button in the call to switch it on.";
            } catch {
              throw cause;
            }
          }
        }

        await postJson(`/api/v1/meetings/${code}/join`);

        localRef.current = stream;
        setLocalStream(stream);
        setMicOn((stream?.getAudioTracks().length ?? 0) > 0);
        setCamOn((stream?.getVideoTracks().length ?? 0) > 0);
        setNotice(note);
        setPhase("live");
      } catch (cause) {
        stream?.getTracks().forEach((track) => track.stop());

        if (isEndedError(cause)) {
          setPhase("ended");
          return;
        }

        setNotice(mediaErrorMessage(cause));
        setPhase("lobby");
      } finally {
        setJoining(false);
      }
    },
    [code, joining, permission],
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

  /** Turns one device on inside the call, without leaving the room. */
  const startDevice = useCallback(
    async (kind: DeviceKind) => {
      if (acquiring) return;
      setAcquiring(kind);
      setNotice(null);

      const device = kind === "audio" ? "microphone" : "camera";

      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error(
            "This browser cannot open the camera or microphone here. Open UniBridge over https or on localhost.",
          );
        }

        // Asking a permanently blocked device just hangs with no prompt.
        if ((kind === "audio" ? permission?.microphone : permission?.camera) === "denied") {
          throw new DOMException(
            `The ${device} is blocked for this site. Allow it in the site settings, or open UniBridge in Chrome or Edge, then press this button again.`,
            "NotAllowedError",
          );
        }

        const obtained = await navigator.mediaDevices.getUserMedia(
          kind === "audio" ? { audio: true } : { video: true },
        );
        const track = obtained.getTracks()[0];
        if (!track) throw new Error("No device was found.");

        const current = localRef.current ?? new MediaStream();
        current.addTrack(track);
        localRef.current = current;

        for (const peer of peersRef.current.values()) {
          void peer.senders[kind]?.replaceTrack(track);
        }

        setLocalStream(new MediaStream(current.getTracks()));
        if (kind === "audio") setMicOn(true);
        else setCamOn(true);
      } catch (cause) {
        setNotice(
          isDeviceError(cause) &&
            (cause.name === "NotAllowedError" ||
              cause.name === "PermissionDeniedError" ||
              cause.name === "SecurityError")
            ? cause.message
            : mediaErrorMessage(cause),
        );
      } finally {
        setAcquiring(null);
      }
    },
    [acquiring, permission],
  );

  /* Browsers know a device is blocked before we ask; surface it up front. */
  const readPermission = useCallback(async (): Promise<PermissionSnapshot> => {
    const [camera, microphone] = await Promise.all([
      permissionState("camera"),
      permissionState("microphone"),
    ]);
    const snapshot: PermissionSnapshot = {
      camera,
      microphone,
      embedded: window.self !== window.top,
      host: window.location.host,
    };
    setPermission(snapshot);
    return snapshot;
  }, []);

  useEffect(() => {
    void readPermission();
  }, [readPermission]);

  /** Asked from the permission bar, so the browser prompt has a user gesture. */
  const requestAccess = useCallback(async () => {
    if (requesting) return;
    setRequesting(true);
    setNotice(null);

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error(
          "This browser cannot open the camera or microphone here. Open UniBridge over https or on localhost.",
        );
      }

      const current = await readPermission();
      if (current.camera === "denied" || current.microphone === "denied") {
        throw new DOMException(
          `The ${current.camera === "denied" ? "camera" : "microphone"} is blocked for this site, so the browser will not ask. Allow it in the site settings, then press Check again.`,
          "NotAllowedError",
        );
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
      stream.getTracks().forEach((track) => track.stop());
      await readPermission();
    } catch (cause) {
      const current = await readPermission();
      if (current.camera !== "denied" && current.microphone !== "denied") {
        setNotice(mediaErrorMessage(cause));
      }
    } finally {
      setRequesting(false);
    }
  }, [readPermission, requesting]);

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
        if (isEndedError(cause)) {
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
      setNotice("Could not copy the link. Copy it from the address bar instead.");
    }
  };

  const others = participants.filter((person) => !person.isSelf);
  const hasAudio = (localStream?.getAudioTracks().length ?? 0) > 0;
  const hasVideo = (localStream?.getVideoTracks().length ?? 0) > 0;
  if (phase === "lobby") {
    return (
      <div className="mx-auto max-w-[560px] space-y-3">
        {permission ? (
          <PermissionBar
            state={permission}
            busy={requesting}
            onAllow={() => void requestAccess()}
            onRecheck={() => void readPermission()}
          />
        ) : null}
        <div className="app-card p-6">
        <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-teal">
          Ready to join?
        </p>
        <h2 className="mt-1 text-[16px] font-bold text-ink">{title}</h2>
        <p className="mt-1 text-[12.5px] text-slate-ink">
          Room {code} · you join as {selfName}
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          <DeviceToggle
            label="Microphone"
            icon={wantMic ? "mic" : "micOff"}
            on={wantMic}
            onToggle={() => setWantMic((value) => !value)}
          />
          <DeviceToggle
            label="Camera"
            icon={wantCam ? "video" : "videoOff"}
            on={wantCam}
            onToggle={() => setWantCam((value) => !value)}
          />
        </div>

        {notice ? (
          <p className="mt-3 rounded-lg border border-[#f3d9a4] bg-amber-tint px-3 py-2 text-[12px] leading-relaxed text-[#92400e]">
            {notice}
          </p>
        ) : null}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void join({ mic: wantMic, cam: wantCam })}
            disabled={joining}
            className="inline-flex h-9 items-center rounded-lg bg-teal px-3.5 text-[12.5px] font-semibold text-white hover:bg-teal-deep disabled:opacity-60"
          >
            {joining ? "Joining…" : "Join now"}
          </button>
          <button
            type="button"
            onClick={() => void join({ mic: false, cam: false })}
            disabled={joining}
            className="inline-flex h-9 items-center rounded-lg border border-line bg-white px-3.5 text-[12.5px] font-semibold text-ink hover:bg-mist disabled:opacity-60"
          >
            Join without camera and microphone
          </button>
        </div>

        <p className="mt-4 text-[11.5px] leading-relaxed text-slate-ink">
          Your devices stay on this device; the room only carries them between participants.
        </p>
        </div>
      </div>
    );
  }

  if (phase === "ended") {
    return (
      <div className="app-card mx-auto max-w-[520px] p-6 text-center">
        <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-amber-tint text-[#b45309]">
          <Icon name="alert" />
        </span>
        <h2 className="mt-3 text-[16px] font-bold text-ink">This meeting is no longer available</h2>
        <p className="mt-1.5 text-[12.5px] leading-relaxed text-slate-ink">
          It may have ended or been removed by the host.
        </p>
        <div className="mt-4 flex justify-center">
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
        <div
          className={cx(
            "mx-auto grid gap-3",
            others.length === 0 ? "max-w-[760px]" : "sm:grid-cols-2",
          )}
        >
          {localStream ? (
            <VideoTile stream={localStream} label={selfName} muted isSelf />
          ) : (
            <PlaceholderTile label={`${selfName} (you)`} note="Camera and microphone off" />
          )}
          {others.map((person) => {
            const stream = remoteStreams[person.userId];
            return stream ? (
              <VideoTile key={person.userId} stream={stream} label={person.displayName} />
            ) : (
              <PlaceholderTile key={person.userId} label={person.displayName} note="Camera off" />
            );
          })}
        </div>

        {!localStream ? (
          <p className="mx-auto mt-3 max-w-[760px] text-center text-[11.5px] text-white/60">
            You joined without devices — use the camera and microphone buttons to switch them on.
          </p>
        ) : null}

        {others.length === 0 ? (
          <div className="mx-auto mt-3 max-w-[760px] rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-center">
            <p className="text-[12.5px] font-semibold text-white">You&apos;re the only one here</p>
            <p className="mt-0.5 text-[11.5px] text-white/55">
              Share the invite link and your classmates or staff can join this room.
            </p>
          </div>
        ) : null}

        {notice ? (
          <p className="mx-auto mt-3 max-w-[760px] rounded-lg bg-white/10 px-3 py-2 text-center text-[11.5px] text-white/80">
            {notice}
          </p>
        ) : null}

        <div className="mt-4 flex items-center justify-center gap-2.5">
          <ControlButton
            label={!hasAudio ? "Turn microphone on" : micOn ? "Mute microphone" : "Unmute microphone"}
            icon={hasAudio && micOn ? "mic" : "micOff"}
            active={hasAudio && micOn}
            onClick={() => {
              if (hasAudio) toggleMic();
              else void startDevice("audio");
            }}
            disabled={acquiring !== null}
          />
          <ControlButton
            label={!hasVideo ? "Turn camera on" : camOn ? "Turn camera off" : "Turn camera on"}
            icon={hasVideo && camOn ? "video" : "videoOff"}
            active={hasVideo && camOn}
            onClick={() => {
              if (hasVideo) toggleCam();
              else void startDevice("video");
            }}
            disabled={acquiring !== null}
          />
          <ControlButton label="Leave meeting" icon="logout" onClick={() => hangUp(true)} danger />
        </div>
      </div>
    </div>
  );
}
