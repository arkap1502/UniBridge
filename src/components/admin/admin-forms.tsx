"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { PasswordField, SelectField, TextField } from "@/components/ui/field";
import { RequestError, deleteJson, patchJson, postJson } from "@/lib/client/api";

function message(caught: unknown, fallback: string): string {
  return caught instanceof RequestError ? caught.message : fallback;
}

/** College profile corrections. The server decides which fields may change. */
export function CollegeProfileForm({
  college,
  canEditOfficialEmail,
}: {
  college: {
    id: string;
    name: string;
    city: string | null;
    state: string | null;
    address: string | null;
    pincode: string | null;
    phone: string | null;
    website: string | null;
    officialEmail: string | null;
    contactPerson: string | null;
    contactDesignation: string | null;
  };
  canEditOfficialEmail: boolean;
}) {
  const router = useRouter();
  const [form, setForm] = useState({
    name: college.name,
    city: college.city ?? "",
    state: college.state ?? "",
    address: college.address ?? "",
    pincode: college.pincode ?? "",
    phone: college.phone ?? "",
    website: college.website ?? "",
    officialEmail: college.officialEmail ?? "",
    contactPerson: college.contactPerson ?? "",
    contactDesignation: college.contactDesignation ?? "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  function update(key: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
    setDone(false);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await patchJson(`/api/v1/admin/colleges/${college.id}`, form);
      setDone(true);
      router.refresh();
    } catch (caught) {
      setError(message(caught, "Could not save the profile."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      {error ? <Alert tone="error">{error}</Alert> : null}
      {done ? <Alert tone="success">College profile updated.</Alert> : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <TextField
          label="College name"
          name="name"
          value={form.name}
          onChange={(event) => update("name", event.target.value)}
          maxLength={120}
          required
        />
        <TextField
          label="Official email"
          name="officialEmail"
          type="email"
          value={form.officialEmail}
          onChange={(event) => update("officialEmail", event.target.value)}
          disabled={!canEditOfficialEmail}
          hint={canEditOfficialEmail ? undefined : "Ask the platform team to change this."}
        />
        <TextField
          label="City"
          name="city"
          value={form.city}
          onChange={(event) => update("city", event.target.value)}
          maxLength={60}
        />
        <TextField
          label="State"
          name="state"
          value={form.state}
          onChange={(event) => update("state", event.target.value)}
          maxLength={60}
        />
        <TextField
          label="Address"
          name="address"
          value={form.address}
          onChange={(event) => update("address", event.target.value)}
          maxLength={160}
        />
        <TextField
          label="PIN code"
          name="pincode"
          value={form.pincode}
          onChange={(event) => update("pincode", event.target.value)}
          maxLength={6}
          inputMode="numeric"
        />
        <TextField
          label="Phone"
          name="phone"
          value={form.phone}
          onChange={(event) => update("phone", event.target.value)}
          maxLength={20}
        />
        <TextField
          label="Website"
          name="website"
          value={form.website}
          onChange={(event) => update("website", event.target.value)}
          maxLength={120}
        />
        <TextField
          label="Contact person"
          name="contactPerson"
          value={form.contactPerson}
          onChange={(event) => update("contactPerson", event.target.value)}
          maxLength={80}
        />
        <TextField
          label="Contact designation"
          name="contactDesignation"
          value={form.contactDesignation}
          onChange={(event) => update("contactDesignation", event.target.value)}
          maxLength={60}
        />
      </div>

      <Button type="submit" variant="secondary" loading={busy}>
        Save profile
      </Button>
    </form>
  );
}

/** Invites an administrator. No password is chosen or emailed here. */
export function InviteForm({
  canInviteSuperAdmin,
  colleges,
  lockedCollegeId,
}: {
  canInviteSuperAdmin: boolean;
  colleges: { id: string; name: string }[];
  lockedCollegeId: string | null;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState(canInviteSuperAdmin ? "PLATFORM_ADMIN" : "COLLEGE_ADMIN");
  const [collegeId, setCollegeId] = useState(lockedCollegeId ?? colleges[0]?.id ?? "");
  const [staffId, setStaffId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setInviteUrl(null);
    try {
      const result = await postJson<{ inviteId: string; devInviteUrl: string | null }>(
        "/api/v1/admin/administrators",
        {
          email: email.trim(),
          fullName: fullName.trim(),
          role,
          collegeId: role === "COLLEGE_ADMIN" ? collegeId : undefined,
          staffId: role === "COLLEGE_ADMIN" ? staffId.trim() : undefined,
        },
      );
      setEmail("");
      setFullName("");
      setStaffId("");
      setInviteUrl(result.devInviteUrl);
      router.refresh();
    } catch (caught) {
      setError(message(caught, "Could not send the invitation."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      {error ? <Alert tone="error">{error}</Alert> : null}
      {inviteUrl ? (
        <Alert tone="success">
          Invitation created. Development link: <span className="break-all font-mono">{inviteUrl}</span>
        </Alert>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <TextField
          label="Full name"
          name="inviteName"
          value={fullName}
          onChange={(event) => setFullName(event.target.value)}
          maxLength={80}
          required
        />
        <TextField
          label="Work email"
          name="inviteEmail"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          maxLength={254}
          required
        />
        <SelectField
          label="Role"
          name="inviteRole"
          value={role}
          onChange={(event) => setRole(event.target.value)}
        >
          {canInviteSuperAdmin ? <option value="PLATFORM_ADMIN">Platform super admin</option> : null}
          <option value="COLLEGE_ADMIN">College admin</option>
        </SelectField>

        {role === "COLLEGE_ADMIN" ? (
          <>
            {lockedCollegeId ? (
              <TextField
                label="College"
                name="inviteCollegeLocked"
                value={colleges.find((row) => row.id === lockedCollegeId)?.name ?? "Your college"}
                disabled
              />
            ) : (
              <SelectField
                label="College"
                name="inviteCollege"
                value={collegeId}
                onChange={(event) => setCollegeId(event.target.value)}
                required
              >
                {colleges.length === 0 ? <option value="">No active colleges</option> : null}
                {colleges.map((college) => (
                  <option key={college.id} value={college.id}>
                    {college.name}
                  </option>
                ))}
              </SelectField>
            )}
            <TextField
              label="Staff ID"
              name="inviteStaffId"
              value={staffId}
              onChange={(event) => setStaffId(event.target.value)}
              hint="Issued by the college. Must be unique inside it."
              maxLength={32}
              required
            />
          </>
        ) : null}
      </div>

      <Button type="submit" loading={busy}>
        Send invitation
      </Button>
      <p className="text-[11.5px] leading-relaxed text-slate-ink">
        The invitation link works once and expires in 72 hours. The person sets their own password
        and must add two-step sign-in.
      </p>
    </form>
  );
}

export function RevokeInviteButton({ inviteId }: { inviteId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function revoke() {
    setBusy(true);
    setError(null);
    try {
      await deleteJson(`/api/v1/admin/invites/${inviteId}`);
      router.refresh();
    } catch (caught) {
      setError(message(caught, "Could not revoke the invitation."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={revoke}
        disabled={busy}
        className="rounded-lg border border-line px-2.5 py-1 text-[11px] font-semibold text-slate-ink hover:border-danger/40 hover:text-danger disabled:opacity-50"
      >
        {busy ? "Revoking…" : "Revoke"}
      </button>
      {error ? <Alert tone="error">{error}</Alert> : null}
    </div>
  );
}

/** Global registration switches. Super admin only, with a recent code. */
export function SettingsForm({
  collegeRegistrationOpen,
  studentRegistrationOpen,
}: {
  collegeRegistrationOpen: boolean;
  studentRegistrationOpen: boolean;
}) {
  const router = useRouter();
  const [collegeOpen, setCollegeOpen] = useState(collegeRegistrationOpen);
  const [studentOpen, setStudentOpen] = useState(studentRegistrationOpen);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setDone(false);
    try {
      await patchJson("/api/v1/admin/settings", {
        collegeRegistrationOpen: collegeOpen,
        studentRegistrationOpen: studentOpen,
      });
      setDone(true);
      router.refresh();
    } catch (caught) {
      setError(message(caught, "Could not save the configuration."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {error ? <Alert tone="error">{error}</Alert> : null}
      {done ? <Alert tone="success">Configuration saved.</Alert> : null}

      <label className="flex items-start gap-3 rounded-xl border border-line bg-white p-3">
        <input
          type="checkbox"
          checked={collegeOpen}
          onChange={(event) => setCollegeOpen(event.target.checked)}
          className="mt-1 h-4 w-4 rounded border-line text-teal focus:ring-teal"
        />
        <span>
          <span className="block text-[13px] font-semibold text-ink">College registration</span>
          <span className="block text-[12px] text-slate-ink">
            When off, the public college sign-up endpoint answers 403.
          </span>
        </span>
      </label>

      <label className="flex items-start gap-3 rounded-xl border border-line bg-white p-3">
        <input
          type="checkbox"
          checked={studentOpen}
          onChange={(event) => setStudentOpen(event.target.checked)}
          className="mt-1 h-4 w-4 rounded border-line text-teal focus:ring-teal"
        />
        <span>
          <span className="block text-[13px] font-semibold text-ink">Student registration</span>
          <span className="block text-[12px] text-slate-ink">
            When off, the public student sign-up endpoint answers 403.
          </span>
        </span>
      </label>

      <Button type="submit" loading={busy}>
        Save configuration
      </Button>
    </form>
  );
}

/** Sets the first password from a one-time administrator invitation. */
export function AcceptInviteForm({ token }: { token: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await postJson("/api/v1/admin/invitations/accept", { token, password, confirmPassword });
      router.push("/admin/login?notice=invite");
      router.refresh();
    } catch (caught) {
      setError(message(caught, "Could not set the password."));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      {error ? <Alert tone="error">{error}</Alert> : null}
      <PasswordField
        label="Choose a password"
        name="invitePassword"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        autoComplete="new-password"
        minLength={8}
        required
      />
      <PasswordField
        label="Repeat the password"
        name="invitePasswordConfirm"
        value={confirmPassword}
        onChange={(event) => setConfirm(event.target.value)}
        autoComplete="new-password"
        minLength={8}
        required
      />
      <Button type="submit" loading={busy}>
        Set password and continue
      </Button>
    </form>
  );
}

/** Remembered browsers and other sessions for the signed-in admin. */
export function DevicesPanel({
  devices,
}: {
  devices: { id: string; label: string | null; ip: string | null; lastUsedAt: string; expiresAt: string }[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  async function run(path: string, method: "DELETE", label: string) {
    setBusy(label);
    setError(null);
    setNote(null);
    try {
      if (method === "DELETE") {
        const result = await deleteJson<{ revoked?: number }>(path);
        setNote(
          typeof result?.revoked === "number"
            ? `${result.revoked} item(s) revoked.`
            : "Done.",
        );
      }
      router.refresh();
    } catch (caught) {
      setError(message(caught, "Could not complete that."));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-3">
      {error ? <Alert tone="error">{error}</Alert> : null}
      {note ? <Alert tone="success">{note}</Alert> : null}

      {devices.length === 0 ? (
        <p className="text-[12.5px] text-slate-ink">No remembered browsers.</p>
      ) : (
        <ul className="divide-y divide-line-soft rounded-xl border border-line">
          {devices.map((device) => (
            <li key={device.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
              <div>
                <p className="text-[12.5px] font-semibold text-ink">{device.label ?? "Browser"}</p>
                <p className="text-[11px] text-slate-ink">
                  {device.ip ?? "Unknown address"} · last used{" "}
                  {new Date(device.lastUsedAt).toLocaleDateString("en-GB")} · expires{" "}
                  {new Date(device.expiresAt).toLocaleDateString("en-GB")}
                </p>
              </div>
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => run(`/api/v1/admin/devices/${device.id}`, "DELETE", device.id)}
                className="rounded-lg border border-line px-2.5 py-1 text-[11px] font-semibold text-slate-ink hover:border-danger/40 hover:text-danger disabled:opacity-50"
              >
                {busy === device.id ? "Revoking…" : "Forget"}
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => run("/api/v1/admin/devices", "DELETE", "all-devices")}
          className="rounded-lg border border-line bg-white px-3 py-1.5 text-[12px] font-semibold text-ink hover:border-danger/40 hover:text-danger disabled:opacity-50"
        >
          {busy === "all-devices" ? "Working…" : "Forget all remembered browsers"}
        </button>
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => run("/api/v1/admin/sessions", "DELETE", "sessions")}
          className="rounded-lg border border-line bg-white px-3 py-1.5 text-[12px] font-semibold text-ink hover:border-danger/40 hover:text-danger disabled:opacity-50"
        >
          {busy === "sessions" ? "Working…" : "Sign out other sessions"}
        </button>
      </div>
    </div>
  );
}
