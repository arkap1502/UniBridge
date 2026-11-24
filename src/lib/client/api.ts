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

async function csrfToken(): Promise<string> {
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

type ErrorPayload = { error?: { code?: string; message?: string; details?: ApiFieldError[] } };

export async function postJson<T>(path: string, body: unknown): Promise<T> {
  const token = await csrfToken();

  let response: Response;
  try {
    response = await fetch(path, {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
      headers: {
        "content-type": "application/json",
        "x-csrf-token": token,
      },
      body: JSON.stringify(body),
    });
  } catch {
    throw new RequestError("We could not reach UniBridge. Check your connection.", 0, "NETWORK");
  }

  const payload = (await response.json().catch(() => null)) as (ErrorPayload & { data?: T }) | null;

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
