export type ApiFieldError = { field: string; message: string };

export class RequestError extends Error {
  code: string;
  status: number;
  details: ApiFieldError[];

  constructor(message: string, status: number, code: string, details: ApiFieldError[] = []) {
    super(message);
    this.name = "RequestError";
    this.status = status;
    this.code = code;
    this.details = details;
  }

  fieldError(field: string): string | undefined {
    return this.details.find((detail) => detail.field === field)?.message;
  }
}

/** One token per page load: the nonce lives 12h, so re-fetching it per call is waste. */
let cachedToken: Promise<string> | null = null;

async function fetchToken(): Promise<string> {
  const response = await fetch("/api/v1/auth/csrf", {
    method: "GET",
    credentials: "same-origin",
    cache: "no-store",
  });
  if (!response.ok) {
    throw new RequestError("Could not start a secure session. Reload the page.", 0, "CSRF_UNAVAILABLE");
  }
  const payload = (await response.json()) as { data?: { token?: string } };
  const token = payload.data?.token;
  if (!token) {
    throw new RequestError("Could not start a secure session. Reload the page.", 0, "CSRF_UNAVAILABLE");
  }
  return token;
}

function csrfToken(force = false): Promise<string> {
  if (force) cachedToken = null;
  cachedToken ??= fetchToken().catch((error: unknown) => {
    cachedToken = null;
    throw error;
  });
  return cachedToken;
}

type ErrorPayload = { error?: { code?: string; message?: string; details?: ApiFieldError[] } };

type RequestOptions = {
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
};

async function send(
  path: string,
  { method, body }: RequestOptions,
  serialized: string | undefined,
): Promise<Response> {
  const headers: Record<string, string> = {};

  if (method !== "GET") {
    headers["x-csrf-token"] = await csrfToken();
  }
  if (serialized !== undefined) {
    headers["content-type"] = "application/json";
  }

  try {
    return await fetch(path, {
      method,
      credentials: "same-origin",
      cache: "no-store",
      headers,
      ...(serialized !== undefined ? { body: serialized } : {}),
    });
  } catch {
    throw new RequestError("We could not reach UniBridge. Check your connection.", 0, "NETWORK");
  }
}

/** All API calls go through here: same-origin cookies, JSON and CSRF on writes. */
async function request<T>(path: string, { method, body }: RequestOptions): Promise<T> {
  const serialized = body !== undefined ? JSON.stringify(body) : undefined;

  let response = await send(path, { method, body }, serialized);

  // A rotated secret makes the cached token stale; retry once with a fresh one.
  if (method !== "GET" && response.status === 403) {
    const probe = (await response.clone().json().catch(() => null)) as ErrorPayload | null;
    if (probe?.error?.code === "CSRF_INVALID") {
      response = await send(path, { method, body }, serialized);
    }
  }

  const payload = (await response.json().catch(() => null)) as
    | (ErrorPayload & { data?: T })
    | null;

  if (!response.ok) {
    const error = payload?.error;
    throw new RequestError(
      error?.message ?? "Something went wrong. Please try again.",
      response.status,
      error?.code ?? "UNKNOWN",
      error?.details ?? [],
    );
  }

  return payload?.data as T;
}

export function getJson<T>(path: string): Promise<T> {
  return request<T>(path, { method: "GET" });
}

export function postJson<T>(path: string, body?: unknown): Promise<T> {
  return request<T>(path, { method: "POST", body: body ?? {} });
}

export function putJson<T>(path: string, body: unknown): Promise<T> {
  return request<T>(path, { method: "PUT", body });
}

export function patchJson<T>(path: string, body: unknown): Promise<T> {
  return request<T>(path, { method: "PATCH", body });
}

export function deleteJson<T>(path: string): Promise<T> {
  return request<T>(path, { method: "DELETE" });
}
