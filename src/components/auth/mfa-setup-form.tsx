"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { RequestError, postJson } from "@/lib/client/api";

type SetupPayload = { secret: string; otpauthUri: string; account: string };

/**
 * Forced enrolment during sign-in. The token proves the password was correct;
 * no session exists until one valid code has been entered.
 */
export function MfaSetupForm({ token }: { token: string }) {
  const router = useRouter();
  const started = useRef(false);
  const [setup, setSetup] = useState<SetupPayload | null>(null);
  const [code, setCode] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    postJson<SetupPayload>("/api/v1/auth/mfa/setup", { challengeToken: token })
      .then(setSetup)
      .catch((caught: unknown) =>
        setError(
          caught instanceof RequestError
            ? caught.message
            : "We could not start the setup. Sign in again.",
        ),
      );
  }, [token]);

  async function enable(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const result = await postJson<{ recoveryCodes: string[] }>("/api/v1/auth/mfa/enable", {
        challengeToken: token,
        code,
      });
      setRecoveryCodes(result.recoveryCodes);
    } catch (caught) {
      setError(caught instanceof RequestError ? caught.message : "That did not work. Try again.");
    } finally {
      setLoading(false);
    }
  }

  if (recoveryCodes) {
    return (
      <div className="space-y-4">
        <Alert tone="success">Two-step sign-in is on. Save these recovery codes now.</Alert>
        <p className="text-[12.5px] leading-relaxed text-slate-ink">
          Each code works once if you lose your phone. They are shown only on this screen.
        </p>
        <ul className="grid grid-cols-2 gap-2 rounded-xl border border-line bg-mist/60 p-3 font-mono text-[13px] text-ink">
          {recoveryCodes.map((recovery) => (
            <li key={recovery}>{recovery}</li>
          ))}
        </ul>
        <Button
          type="button"
          onClick={() => {
            router.replace("/dashboard");
            router.refresh();
          }}
        >
          Continue to UniBridge
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={enable} className="space-y-4">
      {error ? <Alert tone="error">{error}</Alert> : null}
      <div>
        <h2 className="text-[15px] font-bold text-ink">Set up two-step sign-in</h2>
        <p className="mt-1 text-[12.5px] leading-relaxed text-slate-ink">
          An administrator account needs a second check. Add this key to any authenticator app, then
          enter the 6-digit code it shows.
        </p>
      </div>

      {setup ? (
        <div className="space-y-2 rounded-xl border border-line bg-mist/60 p-3">
          <p className="text-[11px] font-semibold tracking-[0.12em] text-teal-deep uppercase">
            Setup key
          </p>
          <p className="break-all font-mono text-[13px] text-ink">{setup.secret}</p>
          <a
            href={setup.otpauthUri}
            className="inline-block text-[12px] font-semibold text-teal-deep hover:underline"
          >
            Open in an authenticator app
          </a>
          <p className="text-[11.5px] text-slate-ink">Account: {setup.account}</p>
        </div>
      ) : (
        <p className="text-[12.5px] text-slate-ink">Preparing your setup key…</p>
      )}

      <TextField
        label="6-digit code"
        name="code"
        value={code}
        onChange={(event) => setCode(event.target.value)}
        placeholder="123456"
        autoComplete="one-time-code"
        inputMode="numeric"
        maxLength={6}
        className="[&_input]:font-mono [&_input]:tracking-[0.2em]"
        required
      />

      <Button type="submit" loading={loading} disabled={!setup}>
        {loading ? "Checking…" : "Turn on two-step sign-in"}
      </Button>
    </form>
  );
}
