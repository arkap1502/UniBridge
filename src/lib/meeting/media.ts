/**
 * Pure helpers behind the meeting room's camera and microphone handling.
 *
 * Kept out of the React component so the error mapping, constraint building and
 * device fallback rules can be unit tested without a browser.
 */

export type MediaKind = "audio" | "video";
export type MediaLabel = "camera" | "microphone" | "camera and microphone";

export type MediaErrorKind =
  | "blocked"
  | "missing"
  | "busy"
  | "overconstrained"
  | "insecure"
  | "aborted"
  | "unknown";

export type MediaIssue = {
  /** What went wrong, so the UI can pick an icon and a tone. */
  kind: MediaErrorKind;
  title: string;
  message: string;
  /** The device(s) this issue is about, so the UI can avoid repeating state. */
  medium: MediaLabel;
};

export type MediaContext = {
  host: string;
  /** True when the page runs inside an iframe without device permission. */
  embedded: boolean;
  /** window.isSecureContext: getUserMedia needs HTTPS or localhost. */
  secure: boolean;
  browser: BrowserName;
};
export type BrowserName = "edge" | "chrome" | "other";

export function browserName(userAgent: string): BrowserName {
  if (/Edg\//i.test(userAgent)) return "edge";
  if (/Chrome\//i.test(userAgent) || /Chromium\//i.test(userAgent)) return "chrome";
  return "other";
}

/** The browser's own settings page for a device, where one is known. */
export function siteSettingsUrl(browser: BrowserName, kind: MediaKind): string | null {
  const page = kind === "audio" ? "microphone" : "camera";
  if (browser === "edge") return `edge://settings/content/${page}`;
  if (browser === "chrome") return `chrome://settings/content/${page}`;
  return null;
}

export function mediumLabel(medium: MediaKind | "both"): MediaLabel {
  if (medium === "both") return "camera and microphone";
  return medium === "audio" ? "microphone" : "camera";
}

function errorName(cause: unknown): string | null {
  if (typeof DOMException !== "undefined" && cause instanceof DOMException) return cause.name;
  if (cause instanceof Error) return cause.name;
  if (typeof cause === "object" && cause !== null && "name" in cause) {
    const name = (cause as { name?: unknown }).name;
    return typeof name === "string" ? name : null;
  }
  return null;
}

/** True for failures that mean "this device cannot be opened", not a server error. */
export function isDeviceError(cause: unknown): boolean {
  const name = errorName(cause);
  return (
    name !== null &&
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
      "AbortError",
      "TypeError",
    ].includes(name)
  );
}

/** True when the requested deviceId is gone and the default should be tried. */
export function isOverconstrainedError(cause: unknown): boolean {
  const name = errorName(cause);
  return name === "OverconstrainedError" || name === "ConstraintNotSatisfiedError";
}

/** True when the browser refused permission outright (or the page is insecure). */
export function isPermissionError(cause: unknown): boolean {
  const name = errorName(cause);
  return name === "NotAllowedError" || name === "PermissionDeniedError" || name === "SecurityError";
}

function blockedMessage(medium: MediaLabel, context: MediaContext): string {
  if (!context.secure) return insecureMessage(medium);
  if (context.embedded) {
    return `This page is embedded, and the surrounding page did not allow ${medium} access. Open UniBridge in its own Chrome or Edge tab at ${context.host} and allow the browser prompt, or join without ${medium}.`;
  }
  const kinds: MediaKind[] =
    medium === "camera" ? ["video"] : medium === "microphone" ? ["audio"] : ["video", "audio"];
  const links = kinds
    .map((kind) => siteSettingsUrl(context.browser, kind))
    .filter((url): url is string => url !== null);
  const where =
    links.length === 0
      ? "the site settings for this page (the padlock or camera icon in the address bar)"
      : `the site settings at ${links.join(" and ")}`;
  return `Chrome and Edge remember a block for ${context.host} and will not ask again. Open ${where}, set ${context.host} to Allow, then press Check again.`;
}

function insecureMessage(medium: MediaLabel): string {
  return `The browser only allows the ${medium} on a secure page. Open UniBridge at its https:// address (or http://localhost during development), then try again.`;
}

export function insecureContextIssue(): MediaIssue {
  return {
    kind: "insecure",
    medium: "camera and microphone",
    title: "Camera and microphone need a secure page",
    message: insecureMessage("camera and microphone"),
  };
}

/**
 * Maps a getUserMedia rejection to a message a student or staff member can act
 * on. `medium` names the device(s) the failed request asked for.
 */
export function describeMediaError(
  cause: unknown,
  context: MediaContext,
  medium: MediaKind | "both" = "both",
): MediaIssue {
  const label = mediumLabel(medium);
  const name = errorName(cause);

  switch (name) {
    case "NotAllowedError":
    case "PermissionDeniedError":
    case "SecurityError":
      return {
        kind: "blocked",
        medium: label,
        title: `${capitalise(label)} access is blocked`,
        message: blockedMessage(label, context),
      };
    case "NotFoundError":
    case "DevicesNotFoundError":
      return {
        kind: "missing",
        medium: label,
        title: `No ${label} found`,
        message: `This device reports no ${label}. Plug one in, or choose another device in the list, then press Check again. You can still join and listen.`,
      };
    case "NotReadableError":
    case "TrackStartError":
      return {
        kind: "busy",
        medium: label,
        title: `The ${label} is in use`,
        message: `Another app or browser tab is holding the ${label}. Close it — for example Teams, Zoom, OBS or a second UniBridge tab — then press Check again.`,
      };
    case "AbortError":
      return {
        kind: "aborted",
        medium: label,
        title: "Starting the camera or microphone was interrupted",
        message: "The device did not finish starting. Press Check again, or join without it.",
      };
    case "OverconstrainedError":
    case "ConstraintNotSatisfiedError": {
      const constraint =
        cause instanceof Error && "constraint" in cause
          ? String((cause as { constraint?: unknown }).constraint ?? "")
          : "";
      const detail = constraint ? ` (${constraint})` : "";
      return {
        kind: "overconstrained",
        medium: label,
        title: `The selected ${label} cannot meet the request`,
        message: `The device rejected the requested settings${detail}. Choose another device, or switch it off and join with the other one.`,
      };
    }
    case "TypeError":
      return {
        kind: context.secure ? "unknown" : "insecure",
        medium: label,
        title: context.secure ? "This browser cannot open the camera or microphone" : "Camera and microphone need a secure page",
        message: context.secure
          ? "The browser did not expose a camera or microphone here. Use a recent Chrome or Edge, or join without devices."
          : insecureMessage(label),
      };
    default:
      return {
        kind: "unknown",
        medium: label,
        title: `The ${label} could not be opened`,
        message: `The browser reported ${name ?? "an unknown problem"}. Press Check again, choose another device, or join without ${label}.`,
      };
  }
}

function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export type DeviceList = { audio: MediaDeviceInfo[]; video: MediaDeviceInfo[] };
export type DeviceSelection = { audio: string; video: string };

/** Uses the saved device when it is still present, otherwise the system default. */
export function pickDeviceId(devices: MediaDeviceInfo[], savedId: string | null): string {
  if (savedId && devices.some((device) => device.deviceId === savedId)) return savedId;
  return devices[0]?.deviceId ?? "";
}

/**
 * Chooses the active device per kind. Until permission is granted the browser
 * reports devices with an empty deviceId, so a saved choice is kept instead of
 * being replaced by a blank default the user never picked.
 */
export function mergeSelection(
  list: DeviceList,
  saved: DeviceSelection,
): DeviceSelection {
  const audio = list.audio.some((device) => device.deviceId)
    ? pickDeviceId(list.audio, saved.audio)
    : saved.audio;
  const video = list.video.some((device) => device.deviceId)
    ? pickDeviceId(list.video, saved.video)
    : saved.video;
  return { audio, video };
}

export function deviceConstraints(
  kind: MediaKind,
  deviceId: string | undefined,
): MediaTrackConstraints | true {
  if (!deviceId) return true;
  return { deviceId: { exact: deviceId } };
}

export function streamConstraints(
  audio: boolean | MediaTrackConstraints,
  video: boolean | MediaTrackConstraints,
): MediaStreamConstraints {
  return { audio, video };
}

/** A track that is actually usable, not one that ended because its device left. */
export function isLiveTrack(track: MediaStreamTrack | undefined | null): track is MediaStreamTrack {
  return Boolean(track && track.readyState === "live");
}

/** Splits enumerateDevices() output into the two lists the pickers show. */
export function groupDevices(devices: MediaDeviceInfo[]): DeviceList {
  return {
    audio: devices.filter((device) => device.kind === "audioinput"),
    video: devices.filter((device) => device.kind === "videoinput"),
  };
}

