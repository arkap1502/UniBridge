import { describe, expect, it } from "vitest";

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
  pickDeviceId,
  siteSettingsUrl,
  streamConstraints,
  type MediaContext,
} from "@/lib/meeting/media";

const chrome: MediaContext = {
  host: "app.unibridge.test",
  embedded: false,
  secure: true,
  browser: "chrome",
};

function device(deviceId: string, kind: MediaDeviceKind, label = deviceId): MediaDeviceInfo {
  return { deviceId, kind, label, groupId: "g" } as MediaDeviceInfo;
}

describe("browser detection and settings links", () => {
  it("recognises Edge before Chrome", () => {
    expect(
      browserName(
        "Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
      ),
    ).toBe("edge");
    expect(
      browserName(
        "Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      ),
    ).toBe("chrome");
    expect(browserName("Mozilla/5.0 (X11; Linux) Gecko/20100101 Firefox/133.0")).toBe("other");
  });

  it("points at the camera and microphone pages for Chrome and Edge", () => {
    expect(siteSettingsUrl("chrome", "audio")).toBe("chrome://settings/content/microphone");
    expect(siteSettingsUrl("chrome", "video")).toBe("chrome://settings/content/camera");
    expect(siteSettingsUrl("edge", "audio")).toBe("edge://settings/content/microphone");
    expect(siteSettingsUrl("other", "video")).toBeNull();
  });

  it("names the medium in human words", () => {
    expect(mediumLabel("audio")).toBe("microphone");
    expect(mediumLabel("video")).toBe("camera");
    expect(mediumLabel("both")).toBe("camera and microphone");
  });
});

describe("getUserMedia errors", () => {
  it("explains a permission block and how to undo it", () => {
    const issue = describeMediaError(new DOMException("denied", "NotAllowedError"), chrome, "both");
    expect(issue.kind).toBe("blocked");
    expect(issue.message).toContain("app.unibridge.test");
    expect(issue.message).toContain("chrome://settings/content/camera");
    expect(issue.message).toContain("Check again");
  });

  it("uses the Edge settings path in Edge", () => {
    const issue = describeMediaError(
      new DOMException("denied", "NotAllowedError"),
      { ...chrome, browser: "edge" },
      "audio",
    );
    expect(issue.message).toContain("edge://settings/content/microphone");
  });

  it("explains an embedded preview instead of site settings", () => {
    const issue = describeMediaError(
      new DOMException("denied", "NotAllowedError"),
      { ...chrome, embedded: true },
      "video",
    );
    expect(issue.kind).toBe("blocked");
    expect(issue.message).toContain("embedded");
    expect(issue.message).not.toContain("chrome://");
  });

  it("distinguishes missing devices, busy devices and bad constraints", () => {
    expect(describeMediaError(new DOMException("none", "NotFoundError"), chrome).kind).toBe("missing");
    expect(describeMediaError(new DOMException("busy", "NotReadableError"), chrome).kind).toBe("busy");
    expect(describeMediaError(new DOMException("x", "TrackStartError"), chrome).kind).toBe("busy");
    expect(describeMediaError(new DOMException("x", "OverconstrainedError"), chrome).kind).toBe(
      "overconstrained",
    );
  });

  it("treats an insecure page as its own problem", () => {
    const issue = describeMediaError(
      new TypeError("Cannot read properties of undefined (reading 'getUserMedia')"),
      { ...chrome, secure: false, browser: "chrome" },
    );
    expect(issue.kind).toBe("insecure");
    expect(issue.message).toContain("https");
  });

  it("keeps an unknown failure honest and offers a way forward", () => {
    const issue = describeMediaError(new Error("weird"), chrome, "audio");
    expect(issue.kind).toBe("unknown");
    expect(issue.title).toContain("microphone");
    expect(issue.message).toContain("Check again");
  });

  it("calls out device failures, not application errors", () => {
    expect(isDeviceError(new DOMException("x", "NotAllowedError"))).toBe(true);
    expect(isDeviceError(new DOMException("x", "NotFoundError"))).toBe(true);
    expect(isDeviceError(new TypeError("x"))).toBe(true);
    expect(isDeviceError(new Error("server said no"))).toBe(false);
    expect(isDeviceError(null)).toBe(false);
  });

  it("recognises only the failures a saved device causes", () => {
    expect(isOverconstrainedError(new DOMException("x", "OverconstrainedError"))).toBe(true);
    expect(isOverconstrainedError(new DOMException("x", "ConstraintNotSatisfiedError"))).toBe(true);
    expect(isOverconstrainedError(new DOMException("x", "NotAllowedError"))).toBe(false);
    expect(isOverconstrainedError(new Error("x"))).toBe(false);
  });

  it("tells a refused permission apart from a broken device", () => {
    expect(isPermissionError(new DOMException("x", "NotAllowedError"))).toBe(true);
    expect(isPermissionError(new DOMException("x", "SecurityError"))).toBe(true);
    expect(isPermissionError(new DOMException("x", "NotFoundError"))).toBe(false);
    expect(isPermissionError(new Error("x"))).toBe(false);
  });

  it("links to both settings pages when the whole request was blocked", () => {
    const issue = describeMediaError(new DOMException("denied", "NotAllowedError"), chrome, "both");
    expect(issue.message).toContain("chrome://settings/content/camera");
    expect(issue.message).toContain("chrome://settings/content/microphone");
  });

  it("records which device an issue is about", () => {
    expect(describeMediaError(new DOMException("x", "NotFoundError"), chrome, "audio").medium).toBe(
      "microphone",
    );
    expect(describeMediaError(new DOMException("x", "NotFoundError"), chrome, "video").medium).toBe(
      "camera",
    );
    expect(insecureContextIssue().medium).toBe("camera and microphone");
  });
});

describe("device selection", () => {
  const devices = [
    device("cam-back", "videoinput", "Back camera"),
    device("cam-front", "videoinput", "Front camera"),
    device("mic-1", "audioinput", "Desk microphone"),
  ];

  it("groups inputs by kind and ignores outputs", () => {
    const grouped = groupDevices([...devices, device("speaker", "audiooutput")]);
    expect(grouped.video.map((item) => item.deviceId)).toEqual(["cam-back", "cam-front"]);
    expect(grouped.audio.map((item) => item.deviceId)).toEqual(["mic-1"]);
  });

  it("keeps a saved device that is still connected", () => {
    expect(pickDeviceId(devices.slice(0, 2), "cam-front")).toBe("cam-front");
  });

  it("falls back to the default when the saved device was unplugged", () => {
    expect(pickDeviceId(devices.slice(0, 2), "cam-gone")).toBe("cam-back");
    expect(pickDeviceId([], "cam-front")).toBe("");
  });

  it("keeps a saved choice while the browser hides device ids", () => {
    const hidden = {
      audio: [device("", "audioinput", "")],
      video: [device("", "videoinput", "")],
    };
    expect(mergeSelection(hidden, { audio: "mic-old", video: "cam-old" })).toEqual({
      audio: "mic-old",
      video: "cam-old",
    });
  });

  it("resolves each kind as soon as its real device list arrives", () => {
    const hiddenAudio = {
      audio: [device("", "audioinput", "")],
      video: devices.slice(0, 2),
    };
    expect(mergeSelection(hiddenAudio, { audio: "mic-old", video: "cam-front" })).toEqual({
      audio: "mic-old",
      video: "cam-front",
    });
    expect(mergeSelection(hiddenAudio, { audio: "mic-old", video: "cam-gone" })).toEqual({
      audio: "mic-old",
      video: "cam-back",
    });
    expect(mergeSelection(groupDevices(devices), { audio: "mic-gone", video: "cam-gone" })).toEqual({
      audio: "mic-1",
      video: "cam-back",
    });
  });

  it("asks for an exact device only when one was chosen", () => {
    expect(deviceConstraints("video", "cam-front")).toEqual({ deviceId: { exact: "cam-front" } });
    expect(deviceConstraints("video", "")).toBe(true);
    expect(deviceConstraints("audio", undefined)).toBe(true);
    expect(streamConstraints(true, false)).toEqual({ audio: true, video: false });
  });

  it("only counts a track that has not ended", () => {
    expect(isLiveTrack({ readyState: "live" } as MediaStreamTrack)).toBe(true);
    expect(isLiveTrack({ readyState: "ended" } as MediaStreamTrack)).toBe(false);
    expect(isLiveTrack(undefined)).toBe(false);
  });
});
