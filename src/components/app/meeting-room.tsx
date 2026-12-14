"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { Icon, type IconName } from "@/components/app/icons";
import { getJson, postJson, RequestError } from "@/lib/client/api";
import { cx } from "@/lib/cx";
import {
  browserName,
  describeMediaError,
  deviceConstraints,
  groupDevices,
  insecureContextIssue,
  isDeviceError,
  isLiveTrack,
  isOverconstrainedError,
  isPermissionError,
  mediumLabel,
  mergeSelection,
  siteSettingsUrl,
  streamConstraints,
  type BrowserName,
  type DeviceList,
  type MediaContext,
  type MediaIssue,
  type MediaKind,
} from "@/lib/meeting/media";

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
  /** One sender per medium so a device can be switched on mid-call. */
  senders: Partial<Record<MediaKind, RTCRtpSender>>;
};

type Phase = "lobby" | "live" | "ended";

const POLL_MS = 1200;

const ICE_SERVERS: RTCIceServer[] = [{ urls: "stun:stun.l.google.com:19302" }];

const STORE_MIC = "ub.meet.microphone";
const STORE_CAM = "ub.meet.camera";

type PermissionSnapshot = {
  camera: PermissionState | "unknown";
  microphone: PermissionState | "unknown";
  secure: boolean;
  embedded: boolean;
  host: string;
  browser: BrowserName;
};

/** Carries the already-explained device failure through the join guard. */
class MediaOpenError extends Error {
  issue: MediaIssue;

  constructor(issue: MediaIssue) {
    super(issue.message);
    this.name = "MediaOpenError";
    this.issue = issue;
  }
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

/** Device labels are hidden until permission is granted, so failures are normal. */
async function enumerateDevices(): Promise<DeviceList | null> {
  try {
    if (!navigator.mediaDevices?.enumerateDevices) return null;
    return groupDevices(await navigator.mediaDevices.enumerateDevices());
  } catch {
    return null;
  }
}

function savedDevice(key: string): string {
  try {
    return window.localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

function rememberDevice(key: string, deviceId: string): void {
  try {
    if (deviceId) window.localStorage.setItem(key, deviceId);
    else window.localStorage.removeItem(key);
  } catch {
    // A blocked storage API is not a reason to fail the call.
  }
}

/** The room is gone or was ended by its host. */
function isEndedError(cause: unknown): boolean {
  return (
    cause instanceof RequestError &&
    (cause.status === 404 || cause.status === 403 || cause.code === "MEETING_ENDED")
  );
}

function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("");
}

function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function permissionWord(state: PermissionState | "unknown" | undefined, count: number): string {
  if (state === "denied") return "Blocked";
  if (state === "granted") return count === 0 ? "Not found" : "Ready";
  if (state === "prompt") return "Ask on use";
  return "Not checked";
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
  status,
  disabled,
  onToggle,
}: {
  label: string;
  icon: IconName;
  on: boolean;
  status: "On" | "Off" | "Ask on join" | "Blocked" | "No device" | "Unavailable";
  disabled?: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={on}
      disabled={disabled}
      className={cx(
        "inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-[12.5px] font-semibold transition disabled:opacity-50",
        on
          ? "border-teal/40 bg-teal-tint text-teal-deep"
          : status === "Blocked"
            ? "border-[#f3d9a4] bg-amber-tint text-[#92400e]"
            : "border-line bg-white text-slate-ink hover:bg-mist",
      )}
    >
      <Icon name={icon} className="h-4 w-4" />
      {label}
      <span className="text-[11px] font-medium opacity-70">{status}</span>
    </button>
  );
}

function DevicePicker({
  label,
  devices,
  value,
  disabled,
  onChange,
}: {
  label: string;
  devices: MediaDeviceInfo[];
  value: string;
  disabled?: boolean;
  onChange: (deviceId: string) => void;
}) {
  const known = devices.some((device) => device.deviceId === value);
  return (
    <label className="block text-[11px] font-semibold text-slate-ink">
      {label}
      <select
        value={known ? value : ""}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled || devices.length === 0}
        className="mt-1 h-9 w-full rounded-lg border border-line bg-white px-2.5 text-[12.5px] font-medium text-ink disabled:opacity-60"
      >
        {devices.length === 0 ? <option value="">No device found</option> : null}
        {!known ? <option value="">System default</option> : null}
        {devices.map((device, index) => (
          <option key={device.deviceId || `device-${index}`} value={device.deviceId}>
            {device.label || `${label} ${index + 1}`}
          </option>
        ))}
      </select>
    </label>
  );
}

/** True when the bar's own status text already says exactly what the issue says. */
function issueAlreadyShown(
  issue: MediaIssue,
  state: PermissionSnapshot,
  noDevices: boolean,
  insecure: boolean,
): boolean {
  if (issue.kind === "insecure") return insecure;
  if (issue.kind === "missing") return noDevices;
  if (issue.kind !== "blocked") return false;
  if (issue.medium === "camera and microphone") {
    return state.camera === "denied" && state.microphone === "denied";
  }
  return issue.medium === "camera" ? state.camera === "denied" : state.microphone === "denied";
}

/** Reports the state of both devices and offers the recovery path. */
function PermissionBar({
  state,
  devices,
  issue,
  busy,
  onAllow,
  onRecheck,
}: {
  state: PermissionSnapshot;
  devices: DeviceList;
  issue: MediaIssue | null;
  busy: boolean;
  onAllow: () => void;
  onRecheck: () => void;
}) {
  const insecure = !state.secure;
  const blockedKinds: MediaKind[] = [];
  if (state.camera === "denied") blockedKinds.push("video");
  if (state.microphone === "denied") blockedKinds.push("audio");
  const blocked = blockedKinds.length > 0;
  const blockedLabel = mediumLabel(blockedKinds.length === 2 ? "both" : (blockedKinds[0] ?? "video"));
  const noDevices =
    state.camera === "granted" && state.microphone === "granted"
      ? devices.video.length + devices.audio.length === 0
      : false;
  const ready = !insecure && !blocked && !noDevices && state.camera === "granted" && state.microphone === "granted";
  /* Ask for whatever is not blocked yet; a single block must not hide the
     prompt for the other device. */
  const canAsk =
    !insecure && !ready && !noDevices && (state.camera !== "denied" || state.microphone !== "denied");

  const settingsLinks = blockedKinds
    .map((kind) => siteSettingsUrl(state.browser, kind))
    .filter((url): url is string => url !== null);
  const settingsWhere =
    settingsLinks.length > 0
      ? `the site settings at ${settingsLinks.join(" and ")}`
      : `the site settings for ${state.host} (the padlock or camera icon in the address bar)`;

  const title = insecure
    ? "Camera and microphone need a secure page"
    : blocked
      ? state.embedded
        ? "Camera and microphone are blocked in this preview"
        : `${capitalise(blockedLabel)} ${blockedKinds.length > 1 ? "are" : "is"} blocked for this site`
      : noDevices
        ? "No camera or microphone found"
        : ready
          ? "Camera and microphone are ready"
          : "Allow camera and microphone";

  const body = insecure
    ? "This page is not on https:// or localhost, so the browser keeps the camera and microphone hidden. Open the https:// address, then press Check again."
    : blocked
      ? state.embedded
        ? `Preview panels cannot open ${blockedLabel}. Open UniBridge in its own Chrome or Edge tab at ${state.host}, allow the prompt, then press Check again.`
        : `The browser remembers a block for ${state.host} and will not ask again. Open ${settingsWhere}, set ${state.host} to Allow, then press Check again. You can also join and switch ${blockedLabel} on later.`
      : noDevices
        ? "This device reports no camera or microphone. Plug one in and press Check again — or join to listen only."
        : ready
          ? "This site is allowed to use them. Press Join now, or check again after plugging in a device."
          : "Your browser asks for them when you press Allow access. You can also skip this and join without them.";

  return (
    <div
      role={blocked || insecure || noDevices ? "alert" : "status"}
      className={cx(
        "flex flex-wrap items-start gap-3 rounded-xl border px-3.5 py-3",
        blocked || insecure || noDevices
          ? "border-[#f3d9a4] bg-amber-tint"
          : ready
            ? "border-teal/25 bg-teal-tint"
            : "border-line bg-white",
      )}
    >
      <span
        className={cx(
          "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white",
          blocked || insecure || noDevices ? "bg-[#b45309]" : "bg-teal",
        )}
      >
        <Icon name={blocked || insecure || noDevices ? "alert" : ready ? "check" : "video"} className="h-3.5 w-3.5" />
      </span>
      <div className="min-w-0 flex-1">
        <p
          className={cx(
            "text-[12.5px] font-semibold",
            blocked || insecure || noDevices ? "text-[#92400e]" : ready ? "text-teal-deep" : "text-ink",
          )}
        >
          {title}
        </p>
        <p
          className={cx(
            "mt-0.5 text-[11.5px] leading-relaxed",
            blocked || insecure || noDevices ? "text-[#92400e]/85" : ready ? "text-teal-deep/80" : "text-slate-ink",
          )}
        >
          {body}
        </p>
        <p className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[10.5px] font-semibold">
          <span className={state.camera === "denied" ? "text-[#92400e]" : "text-teal-deep"}>
            Camera: {permissionWord(state.camera, devices.video.length)}
          </span>
          <span className={state.microphone === "denied" ? "text-[#92400e]" : "text-teal-deep"}>
            Microphone: {permissionWord(state.microphone, devices.audio.length)}
          </span>
          {devices.video.length + devices.audio.length > 0 ? (
            <span className="font-medium text-slate-ink/80">
              {devices.video.length} camera{devices.video.length === 1 ? "" : "s"} · {devices.audio.length} microphone
              {devices.audio.length === 1 ? "" : "s"}
            </span>
          ) : null}
        </p>
        {issue && !issueAlreadyShown(issue, state, noDevices, insecure) ? (
          <p className="mt-1.5 text-[11px] leading-relaxed font-medium text-[#92400e]">
            {issue.title}. {issue.message}
          </p>
        ) : null}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {!insecure ? (
          <button
            type="button"
            onClick={onRecheck}
            className="inline-flex h-8 items-center rounded-lg border border-line bg-white px-3 text-[11.5px] font-semibold text-ink transition hover:bg-mist"
          >
            Check again
          </button>
        ) : null}
        {canAsk ? (
          <button
            type="button"
            onClick={onAllow}
            disabled={busy}
            className="inline-flex h-8 items-center rounded-lg bg-teal px-3 text-[11.5px] font-semibold text-white transition hover:bg-teal-deep disabled:opacity-60"
          >
            {busy ? "Asking…" : "Allow access"}
          </button>
        ) : null}
      </div>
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
  const [issue, setIssue] = useState<MediaIssue | null>(null);
  const [joining, setJoining] = useState(false);
  const [acquiring, setAcquiring] = useState<MediaKind | null>(null);
  const [permission, setPermission] = useState<PermissionSnapshot | null>(null);
  const [devices, setDevices] = useState<DeviceList>({ audio: [], video: [] });
  const [selected, setSelected] = useState<{ audio: string; video: string }>({ audio: "", video: "" });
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
  const permissionRef = useRef<PermissionSnapshot | null>(null);
  const selectedRef = useRef<{ audio: string; video: string }>({ audio: "", video: "" });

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

  const mediaContext = useCallback(
    (): MediaContext => ({
      host: window.location.host,
      embedded: window.self !== window.top,
      secure: window.isSecureContext !== false,
      browser: browserName(navigator.userAgent),
    }),
    [],
  );

  const applyDevices = useCallback((list: DeviceList) => {
    setDevices(list);
    const next = mergeSelection(list, selectedRef.current);
    if (next.audio !== selectedRef.current.audio || next.video !== selectedRef.current.video) {
      selectedRef.current = next;
      setSelected(next);
    }
  }, []);

  const readPermission = useCallback(async (): Promise<PermissionSnapshot> => {
    const [camera, microphone] = await Promise.all([
      permissionState("camera"),
      permissionState("microphone"),
    ]);
    const snapshot: PermissionSnapshot = { camera, microphone, ...mediaContext() };
    permissionRef.current = snapshot;
    setPermission(snapshot);
    const list = await enumerateDevices();
    if (list) applyDevices(list);
    return snapshot;
  }, [applyDevices, mediaContext]);

  // Restore the device choices before the first enumeration overwrites them.
  useEffect(() => {
    const saved = { audio: savedDevice(STORE_MIC), video: savedDevice(STORE_CAM) };
    selectedRef.current = saved;
    setSelected(saved);
  }, []);

  /* Browsers know a device is blocked before we ask; surface it up front. */
  useEffect(() => {
    void readPermission();
  }, [readPermission]);

  /* Keep the state honest when a device is plugged in or a block is lifted. */
  useEffect(() => {
    let cancelled = false;
    const statuses: PermissionStatus[] = [];
    const onChange = () => {
      if (!cancelled) void readPermission();
    };

    const media = navigator.mediaDevices;
    media?.addEventListener?.("devicechange", onChange);

    void (async () => {
      for (const name of ["camera", "microphone"] as const) {
        try {
          const status = await navigator.permissions.query({
            name,
          } as unknown as PermissionDescriptor);
          if (cancelled) return;
          status.addEventListener("change", onChange);
          statuses.push(status);
        } catch {
          // Firefox and Safari do not expose these names; polling on action covers it.
        }
      }
    })();

    return () => {
      cancelled = true;
      media?.removeEventListener?.("devicechange", onChange);
      statuses.forEach((status) => status.removeEventListener("change", onChange));
    };
  }, [readPermission]);

  const chooseDevice = useCallback((kind: MediaKind, deviceId: string) => {
    const next = { ...selectedRef.current, [kind]: deviceId };
    selectedRef.current = next;
    setSelected(next);
    rememberDevice(kind === "audio" ? STORE_MIC : STORE_CAM, deviceId);
  }, []);

  /** Opens the requested media, falling back one device at a time. */
  const acquire = useCallback(
    async (
      requested: { audio: boolean; video: boolean },
    ): Promise<{ stream: MediaStream | null; issues: MediaIssue[]; note: string | null }> => {
      const context = mediaContext();
      if (!requested.audio && !requested.video) return { stream: null, issues: [], note: null };
      if (!navigator.mediaDevices?.getUserMedia) {
        return {
          stream: null,
          issues: [context.secure ? describeMediaError(new TypeError("getUserMedia"), context) : insecureContextIssue()],
          note: null,
        };
      }

      const ids = selectedRef.current;
      const both = requested.audio && requested.video;
      const constraints = streamConstraints(
        requested.audio ? deviceConstraints("audio", ids.audio) : false,
        requested.video ? deviceConstraints("video", ids.video) : false,
      );

      try {
        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        return { stream, issues: [], note: null };
      } catch (cause) {
        if (isOverconstrainedError(cause) && (ids.audio || ids.video)) {
          try {
            const stream = await navigator.mediaDevices.getUserMedia({
              audio: requested.audio,
              video: requested.video,
            });
            return {
              stream,
              issues: [],
              note: "Your saved device was unavailable, so the system default was used.",
            };
          } catch (retry) {
            cause = retry;
          }
        }

        // A missing or busy camera must not cost the microphone, and vice
        // versa. A refused permission is different: asking again would just
        // re-prompt or fail silently, so it is reported as one block.
        if (both && isDeviceError(cause) && !isPermissionError(cause)) {
          const stream = new MediaStream();
          const issues: MediaIssue[] = [];
          for (const kind of ["audio", "video"] as const) {
            try {
              const single = await navigator.mediaDevices.getUserMedia(
                kind === "audio"
                  ? { audio: deviceConstraints("audio", ids.audio) }
                  : { video: deviceConstraints("video", ids.video) },
              );
              single.getTracks().forEach((track) => stream.addTrack(track));
            } catch (singleCause) {
              issues.push(describeMediaError(singleCause, context, kind));
            }
          }
          if (stream.getTracks().length > 0) {
            return {
              stream,
              issues,
              note: `${issues[0]?.title ?? "One device could not be opened"}, so the rest of the call continues without it.`,
            };
          }
          return { stream: null, issues, note: null };
        }

        return {
          stream: null,
          issues: [describeMediaError(cause, context, requested.audio ? "audio" : "video")],
          note: null,
        };
      }
    },
    [mediaContext],
  );

  /** Watches tracks so unplugging or "stop sharing" is reflected in the call. */
  const watchTracks = useCallback((stream: MediaStream) => {
    stream.getTracks().forEach((track) => {
      track.onended = () => {
        const kind: MediaKind = track.kind === "audio" ? "audio" : "video";
        const current = localRef.current;
        if (current?.getTracks().includes(track)) {
          current.removeTrack(track);
          track.stop();
          localRef.current = current;
          setLocalStream(current.getTracks().length > 0 ? new MediaStream(current.getTracks()) : null);
        }
        for (const peer of peersRef.current.values()) {
          void peer.senders[kind]?.replaceTrack(null);
        }
        if (kind === "audio") setMicOn(false);
        else setCamOn(false);
        setNotice(
          `The ${kind === "audio" ? "microphone" : "camera"} was disconnected. Reconnect it, then press the ${
            kind === "audio" ? "microphone" : "camera"
          } button to use it again.`,
        );
      };
    });
  }, []);

  const join = useCallback(
    async (options: { mic: boolean; cam: boolean }) => {
      if (joining) return;
      setJoining(true);
      setNotice(null);
      setIssue(null);

      const context = mediaContext();
      const current = permissionRef.current;
      const cameraDenied = current?.camera === "denied";
      const microphoneDenied = current?.microphone === "denied";
      const requestMic = options.mic && !microphoneDenied;
      const requestCam = options.cam && !cameraDenied;
      const skipped = [
        options.cam && cameraDenied ? "camera" : null,
        options.mic && microphoneDenied ? "microphone" : null,
      ].filter((item): item is string => item !== null);

      let stream: MediaStream | null = null;
      let note: string | null = null;

      try {
        if (options.mic || options.cam) {
          if (!navigator.mediaDevices?.getUserMedia) {
            throw new Error(
              context.secure
                ? "This browser cannot open the camera or microphone here. Use a recent Chrome or Edge, or join without them."
                : "This page is not on https:// or localhost, so the browser hides the camera and microphone. Open the secure address, or join without them.",
            );
          }

          // Answer a permanent block from the known state: asking again would
          // hang with no prompt.
          if (!requestMic && !requestCam) {
            throw new DOMException(
              `${skipped.join(" and ")} access is blocked for this site, so the browser will not ask again.`,
              "NotAllowedError",
            );
          }

          const acquired = await acquire({ audio: requestMic, video: requestCam });
          stream = acquired.stream;
          note = acquired.note;
          if (skipped.length > 0) {
            const plural = skipped.length > 1;
            note = `The ${skipped.join(" and ")} ${plural ? "are" : "is"} blocked for this site, so you joined without ${plural ? "them" : "it"}. You can switch ${plural ? "them" : "it"} on once the browser allows ${plural ? "them" : "it"}.`;
            const kept = skipped.map((item) =>
              describeMediaError(new DOMException("blocked", "NotAllowedError"), context, item === "camera" ? "video" : "audio"),
            );
            setIssue(kept[0] ?? null);
          } else if (acquired.issues.length > 0) {
            setIssue(acquired.issues[0] ?? null);
          }

          if (!stream || !stream.getTracks().some(isLiveTrack)) {
            const failure =
              acquired.issues[0] ??
              describeMediaError(
                new DOMException("No device", "NotFoundError"),
                context,
                requestMic && requestCam ? "both" : requestMic ? "audio" : "video",
              );
            // Nothing was found for either device: joining muted is more useful
            // than a dead-end in the lobby. Permission refusals still stop here.
            const allMissing =
              acquired.issues.length > 0 && acquired.issues.every((item) => item.kind === "missing");
            if (allMissing && requestMic && requestCam) {
              note = `${describeMediaError(new DOMException("No device", "NotFoundError"), context, "both").title}. You joined without camera and microphone — use the buttons in the call if a device becomes available.`;
              setIssue(null);
            } else {
              throw new MediaOpenError(failure);
            }
          }
        }

        await postJson(`/api/v1/meetings/${code}/join`);

        if (stream) watchTracks(stream);
        localRef.current = stream;
        setLocalStream(stream ? new MediaStream(stream.getTracks()) : null);
        setMicOn(stream?.getAudioTracks().some(isLiveTrack) ?? false);
        setCamOn(stream?.getVideoTracks().some(isLiveTrack) ?? false);
        setNotice(note);
        setPhase("live");
        void readPermission();
      } catch (cause) {
        stream?.getTracks().forEach((track) => track.stop());

        if (isEndedError(cause)) {
          setPhase("ended");
          return;
        }

        setIssue(
          cause instanceof MediaOpenError
            ? cause.issue
            : describeMediaError(
                cause,
                context,
                options.mic && options.cam ? "both" : options.mic ? "audio" : "video",
              ),
        );
        setPhase("lobby");
        // A refusal or a device change should be visible in the bar at once.
        void readPermission();
      } finally {
        setJoining(false);
      }
    },
    [acquire, code, joining, mediaContext, readPermission, watchTracks],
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
    async (kind: MediaKind) => {
      if (acquiring) return;
      setNotice(null);
      setIssue(null);

      const existing = localRef.current;
      const live = kind === "audio" ? existing?.getAudioTracks().find(isLiveTrack) : existing?.getVideoTracks().find(isLiveTrack);
      if (live) {
        // Never open a second track for a device that is already in the call.
        live.enabled = true;
        if (kind === "audio") setMicOn(true);
        else setCamOn(true);
        return;
      }

      setAcquiring(kind);
      const context = mediaContext();
      const snapshot = permissionRef.current;
      const blocked = kind === "audio" ? snapshot?.microphone === "denied" : snapshot?.camera === "denied";

      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new TypeError("getUserMedia");
        }
        if (blocked) {
          throw new DOMException("blocked", "NotAllowedError");
        }

        let obtained: MediaStream;
        const ids = selectedRef.current;
        try {
          obtained = await navigator.mediaDevices.getUserMedia(
            kind === "audio"
              ? { audio: deviceConstraints("audio", ids.audio) }
              : { video: deviceConstraints("video", ids.video) },
          );
        } catch (cause) {
          if (!isOverconstrainedError(cause)) throw cause;
          obtained = await navigator.mediaDevices.getUserMedia(
            kind === "audio" ? { audio: true } : { video: true },
          );
          setNotice("Your saved device was unavailable, so the system default was used.");
        }

        const track = obtained.getTracks().find((item) => item.kind === kind && isLiveTrack(item));
        if (!track) {
          obtained.getTracks().forEach((item) => item.stop());
          throw new DOMException("No device", "NotFoundError");
        }

        const stream = localRef.current ?? new MediaStream();
        // Drop a stale track of the same kind before adding the new one.
        (kind === "audio" ? stream.getAudioTracks() : stream.getVideoTracks()).forEach((old) => {
          old.stop();
          stream.removeTrack(old);
        });
        stream.addTrack(track);
        watchTracks(new MediaStream([track]));

        localRef.current = stream;
        for (const peer of peersRef.current.values()) {
          void peer.senders[kind]?.replaceTrack(track);
        }

        setLocalStream(new MediaStream(stream.getTracks()));
        if (kind === "audio") setMicOn(true);
        else setCamOn(true);
        void readPermission();
      } catch (cause) {
        setIssue(describeMediaError(cause, context, kind));
        void readPermission();
      } finally {
        setAcquiring(null);
      }
    },
    [acquiring, mediaContext, readPermission, watchTracks],
  );

  /** Asked from the permission bar, so the browser prompt has a user gesture. */
  const requestAccess = useCallback(async () => {
    if (requesting) return;
    setRequesting(true);
    setNotice(null);
    setIssue(null);

    const context = mediaContext();
    // What this attempt asked for, so a refusal names the right device.
    let asked: MediaKind | "both" = "both";

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new TypeError("getUserMedia");
      }

      const snapshot = await readPermission();
      const audio = snapshot.microphone !== "denied";
      const video = snapshot.camera !== "denied";
      asked = audio && video ? "both" : audio ? "audio" : video ? "video" : "both";
      if (!audio && !video) {
        throw new DOMException("blocked", "NotAllowedError");
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio, video });
        stream.getTracks().forEach((track) => track.stop());
      } catch (cause) {
        if (!audio || !video || !isDeviceError(cause) || isPermissionError(cause)) throw cause;
        // Ask one at a time so a single blocked device does not hide the other.
        const issues: MediaIssue[] = [];
        for (const kind of ["audio", "video"] as const) {
          try {
            const single = await navigator.mediaDevices.getUserMedia(
              kind === "audio"
                ? { audio: deviceConstraints("audio", selectedRef.current.audio) }
                : { video: deviceConstraints("video", selectedRef.current.video) },
            );
            single.getTracks().forEach((track) => track.stop());
          } catch (singleCause) {
            issues.push(describeMediaError(singleCause, context, kind));
          }
        }
        if (issues.length > 0) setIssue(issues[0] ?? null);
      }

      await readPermission();
    } catch (cause) {
      setIssue(describeMediaError(cause, context, asked));
      await readPermission();
    } finally {
      setRequesting(false);
    }
  }, [mediaContext, readPermission, requesting]);

  /** Re-reads browser state without prompting, for after a settings change. */
  const checkAgain = useCallback(async () => {
    setNotice(null);
    setIssue(null);
    await readPermission();
  }, [readPermission]);

  /* Turns a lobby toggle on with a real permission request, never a fake "on". */
  const toggleWant = useCallback(
    async (kind: MediaKind) => {
      const isOn = kind === "audio" ? wantMic : wantCam;
      const setOn = kind === "audio" ? setWantMic : setWantCam;
      const context = mediaContext();
      const snapshot = permissionRef.current;
      const state = kind === "audio" ? snapshot?.microphone : snapshot?.camera;

      // Explain a block before offering to switch the toggle, so a click in a
      // broken page never looks like a silent change of mind.
      if (state === "denied" || !window.isSecureContext) {
        setIssue(
          state === "denied"
            ? describeMediaError(new DOMException("blocked", "NotAllowedError"), context, kind)
            : insecureContextIssue(),
        );
        return;
      }
      if (isOn) {
        setOn(false);
        return;
      }

      if (!navigator.mediaDevices?.getUserMedia) {
        setIssue(insecureContextIssue());
        return;
      }

      setRequesting(true);
      setIssue(null);
      try {
        const stream = await navigator.mediaDevices.getUserMedia(
          kind === "audio"
            ? { audio: deviceConstraints("audio", selectedRef.current.audio) }
            : { video: deviceConstraints("video", selectedRef.current.video) },
        );
        stream.getTracks().forEach((track) => track.stop());
        setOn(true);
        await readPermission();
      } catch (cause) {
        setOn(false);
        setIssue(describeMediaError(cause, context, kind));
        await readPermission();
      } finally {
        setRequesting(false);
      }
    },
    [mediaContext, readPermission, wantCam, wantMic],
  );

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
  const hasAudio = localStream?.getAudioTracks().some(isLiveTrack) ?? false;
  const hasVideo = localStream?.getVideoTracks().some(isLiveTrack) ?? false;

  const micState = permission?.microphone;
  const camState = permission?.camera;
  const micBlocked = micState === "denied";
  const camBlocked = camState === "denied";
  const insecure = permission !== null && !permission.secure;
  const micMissing = micState === "granted" && devices.audio.length === 0;
  const camMissing = camState === "granted" && devices.video.length === 0;
  const effectiveMic = wantMic && !micBlocked && !insecure;
  const effectiveCam = wantCam && !camBlocked && !insecure;

  /* "On" only when the browser has already allowed the device; otherwise the
     label promises a prompt at join, never a device that is silently off. */
  const micStatus = insecure
    ? "Unavailable"
    : micBlocked
      ? "Blocked"
      : micMissing
        ? "No device"
        : !effectiveMic
          ? "Off"
          : micState === "granted"
            ? "On"
            : "Ask on join";
  const camStatus = insecure
    ? "Unavailable"
    : camBlocked
      ? "Blocked"
      : camMissing
        ? "No device"
        : !effectiveCam
          ? "Off"
          : camState === "granted"
            ? "On"
            : "Ask on join";

  if (phase === "lobby") {
    return (
      <div className="mx-auto max-w-[560px] space-y-3">
        {permission ? (
          <PermissionBar
            state={permission}
            devices={devices}
            issue={issue}
            busy={requesting}
            onAllow={() => void requestAccess()}
            onRecheck={() => void checkAgain()}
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
            icon={effectiveMic ? "mic" : "micOff"}
            on={effectiveMic}
            status={micStatus}
            disabled={joining || requesting}
            onToggle={() => void toggleWant("audio")}
          />
          <DeviceToggle
            label="Camera"
            icon={effectiveCam ? "video" : "videoOff"}
            on={effectiveCam}
            status={camStatus}
            disabled={joining || requesting}
            onToggle={() => void toggleWant("video")}
          />
        </div>

        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <DevicePicker
            label="Microphone device"
            devices={devices.audio}
            value={selected.audio}
            disabled={insecure || micBlocked || requesting}
            onChange={(deviceId) => chooseDevice("audio", deviceId)}
          />
          <DevicePicker
            label="Camera device"
            devices={devices.video}
            value={selected.video}
            disabled={insecure || camBlocked || requesting}
            onChange={(deviceId) => chooseDevice("video", deviceId)}
          />
        </div>

        {notice ? (
          <p className="mt-3 rounded-lg border border-line bg-mist px-3 py-2 text-[12px] leading-relaxed text-slate-ink">
            {notice}
          </p>
        ) : null}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void join({ mic: wantMic, cam: wantCam })}
            disabled={joining || requesting}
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
          {hasVideo && localStream ? (
            <VideoTile stream={localStream} label={selfName} muted isSelf />
          ) : (
            <PlaceholderTile
              label={`${selfName} (you)`}
              note={
                hasAudio
                  ? "Camera off · microphone on"
                  : "Camera and microphone off"
              }
            />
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

        {!hasAudio && !hasVideo ? (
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

        {issue ? (
          <div className="mx-auto mt-3 flex max-w-[760px] flex-wrap items-start justify-between gap-2 rounded-lg border border-[#f3d9a4] bg-amber-tint px-3 py-2 text-[11.5px] leading-relaxed text-[#92400e]">
            <p className="min-w-0 flex-1">
              <span className="font-semibold">{issue.title}.</span> {issue.message}
            </p>
            <button
              type="button"
              onClick={() => void checkAgain()}
              className="inline-flex h-7 shrink-0 items-center rounded-md border border-[#e5c98a] bg-white px-2.5 text-[11px] font-semibold text-[#92400e] hover:bg-amber-tint"
            >
              Check again
            </button>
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
