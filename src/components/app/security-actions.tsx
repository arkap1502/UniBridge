"use client";

import { useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { PasswordField, TextField } from "@/components/ui/field";
import { RequestError, postJson } from "@/lib/client/api";

function message(caught: unknown, fallback: string): string {
  return caught instanceof RequestError ? caught.message : fallback;
}

/** Turn MFA on or off from the signed-in security page. */
export function MfaPanel({
  enabled,
  required,
  recoveryCodesLeft,
}: {
  enabled: boolean;
  required: boolean;
  recoveryCodesLeft: number;
}) {
  const [setupKey, setSetupKey] = useState<string | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setBusy(true);
    setError(null);
    try {
      const result = await postJson<{ secret: string }>("/api/v1/auth/mfa/setup", {});
      setSetupKey(result.secret);
    } catch (caught) {
      setError(message(caught, "Could not start setup."));
    } finally {
      setBusy(false);
    }
  }

  async function enable(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result = await postJson<{ recoveryCodes: string[] }>("/api/v1/auth/mfa/enable", { code });
      setRecoveryCodes(result.recoveryCodes);
      setSetupKey(null);
    } catch (caught) {
      setError(message(caught, "That code was not accepted."));
    } finally {
      setBusy(false);
    }
  }

  async function disable(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await postJson("/api/v1/auth/mfa/disable", { password, code });
      setPassword("");
      setCode("");
      window.location.reload();
    } catch (caught) {
      setError(message(caught, "Could not turn it off."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      {error ? <Alert tone="error">{error}</Alert> : null}

      {recoveryCodes ? (
        <div className="space-y-2">
          <Alert tone="success">Two-step sign-in is on. Save these recovery codes.</Alert>
          <ul className="grid grid-cols-2 gap-2 rounded-xl border border-line bg-mist/60 p-3 font-mono text-[13px] text-ink">
            {recoveryCodes.map((recovery) => (
              <li key={recovery}>{recovery}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {enabled ? (
        <>
          <p className="text-[12.5px] leading-relaxed text-slate-ink">
            On. {recoveryCodesLeft} recovery code{recoveryCodesLeft === 1 ? "" : "s"} left.
            {required ? " Your role must keep this on." : ""}
          </p>
          {required ? null : (
            <form onSubmit={disable} className="space-y-3">
              <PasswordField
                label="Password"
                name="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                required
              />
              <TextField
                label="Current code"
                name="code"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                inputMode="numeric"
                maxLength={20}
                required
              />
              <Button type="submit" variant="secondary" loading={busy}>
                Turn off two-step sign-in
              </Button>
            </form>
          )}
        </>
      ) : setupKey ? (
        <form onSubmit={enable} className="space-y-3">
          <div className="rounded-xl border border-line bg-mist/60 p-3">
            <p className="text-[11px] font-semibold tracking-[0.12em] text-teal-deep uppercase">
              Setup key
            </p>
            <p className="mt-1 break-all font-mono text-[13px] text-ink">{setupKey}</p>
          </div>
          <TextField
            label="6-digit code"
            name="code"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            inputMode="numeric"
            maxLength={6}
            required
          />
          <Button type="submit" loading={busy}>
            Turn on
          </Button>
        </form>
      ) : (
        <>
          <p className="text-[12.5px] leading-relaxed text-slate-ink">
            Off. A code from an authenticator app makes a stolen password much less useful.
          </p>
          <Button type="button" variant="secondary" loading={busy} onClick={start}>
            Set up two-step sign-in
          </Button>
        </>
      )}
    </div>
  );
}

export function PasswordForm() {
  const [currentPassword, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result = await postJson<{ otherSessionsSignedOut: number }>(
        "/api/v1/auth/password/change",
        { currentPassword, password, confirmPassword },
      );
      setDone(result.otherSessionsSignedOut);
      setCurrent("");
      setPassword("");
      setConfirm("");
    } catch (caught) {
      setError(message(caught, "Could not change the password."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      {error ? <Alert tone="error">{error}</Alert> : null}
      {done !== null ? (
        <Alert tone="success">
          Password changed. {done} other device{done === 1 ? " was" : "s were"} signed out.
        </Alert>
      ) : null}
      <PasswordField
        label="Current password"
        name="currentPassword"
        value={currentPassword}
        onChange={(event) => setCurrent(event.target.value)}
        autoComplete="current-password"
        required
      />
      <PasswordField
        label="New password"
        name="password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        autoComplete="new-password"
        minLength={8}
        required
      />
      <PasswordField
        label="Repeat new password"
        name="confirmPassword"
        value={confirmPassword}
        onChange={(event) => setConfirm(event.target.value)}
        autoComplete="new-password"
        required
      />
      <Button type="submit" loading={busy}>
        Change password
      </Button>
    </form>
  );
}

export function SignOutOthers() {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setError(null);
    try {
      const result = await postJson<{ signedOut: number }>(
        "/api/v1/auth/sessions/revoke-others",
        {},
      );
      setDone(result.signedOut);
    } catch (caught) {
      setError(message(caught, "Could not sign out the other devices."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      {error ? <Alert tone="error">{error}</Alert> : null}
      {done !== null ? (
        <p className="text-[12px] text-slate-ink">
          {done} other session{done === 1 ? "" : "s"} ended.
        </p>
      ) : null}
      <Button type="button" variant="secondary" loading={busy} onClick={run}>
        Sign out all other devices
      </Button>
    </div>
  );
}
