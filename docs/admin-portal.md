# UniBridge Admin Portal

The admin portal lives at `/admin` with its own sign-in at `/admin/login`. It is
separate from the student and college screens, which keep working unchanged.

## Roles

| Role | Scope | Who holds it |
|------|-------|--------------|
| `PLATFORM_ADMIN` | Whole platform | Platform super admin. Must always hold a second factor. |
| `COLLEGE_ADMIN` | One college | Runs a college profile, its people, its verifications and its audit trail. |

Rules, enforced on the server for every page and every API call:

- A college admin can only reach rows where `college_id` equals the college on
  the session. A request parameter cannot change this.
- A college admin can never become a super admin, and cannot assign a role.
- A super admin role is never assignable through an account edit. It is granted
  only by a one-time invitation from an existing super admin.
- No public admin registration exists. No admin password is seeded in code.

## Provisioning the first super admin

1. Generate a long random value and set it for the deployment only:

   ```bash
   node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
   export ADMIN_BOOTSTRAP_TOKEN="<that value>"
   ```

2. Run the one-time command:

   ```bash
   npm run admin:bootstrap -- --email ops@example.edu --name "Ops Lead" --token "$ADMIN_BOOTSTRAP_TOKEN"
   ```

3. Open the printed `/reset-password?token=...` link, choose a password, then
   sign in at `/admin/login`. The portal forces authenticator enrolment before
   any admin screen opens.

The command refuses to run when a super admin already exists, or when the
`admin.bootstrap.completed` setting is present. Remove
`ADMIN_BOOTSTRAP_TOKEN` after the first run.

## Additional administrators

A super admin, or a college admin for their own college, opens
**Administrators → Invite**. The invitation:

- creates no account until the link is used;
- stores only the SHA-256 hash of the token;
- expires in 72 hours and works once;
- records who invited whom in the audit log.

The invited person sets their own password, then signs in and enrols a second
factor.

## Sign-in and sessions

- Email and password, Argon2id hashing, generic failure text and timing.
- Rate limits per address, per email and per account, plus progressive delays
  after repeated wrong passwords.
- Second step: TOTP or a recovery code. Mandatory for a super admin.
- **Remember this device** stores a random token in an HttpOnly cookie and only
  its hash in `trusted_devices`. It expires after 180 days and can be forgotten
  from **Security**.
- Sessions are server-side with an HttpOnly, SameSite=Lax cookie and the
  `__Host-` prefix plus `Secure` in production.
- Sensitive actions (college decisions, issuing a College ID, suspending an
  account, role changes, configuration) require a strong check in the last ten
  minutes. Use **Security → Confirm identity** to refresh it.

## Data and audit

- `audit_logs` gains a nullable `college_id`, so a college admin reads only
  their own trail.
- A database trigger rejects `UPDATE` and `DELETE` on `audit_logs`; the table is
  append-only.
- The portal never reads a password hash into a response. Account pages show
  counts, status and activity only.

## API surface

| Method and path | Purpose |
|-----------------|---------|
| `POST /api/v1/admin/auth/login` | Email + password |
| `POST /api/v1/admin/auth/mfa` | Second step, optional remembered device |
| `POST /api/v1/admin/auth/step-up` | Refresh the strong-check time |
| `POST /api/v1/admin/auth/logout` | End the session, keep the device |
| `GET /api/v1/admin/overview` | Dashboard figures |
| `GET /api/v1/admin/colleges` | Directory, filtered |
| `GET/POST/PATCH /api/v1/admin/colleges/:id` | Detail, decision, profile |
| `POST /api/v1/admin/colleges/:id/code` | Issue a new College ID |
| `GET /api/v1/admin/accounts`, `GET/PATCH /api/v1/admin/accounts/:id` | People and changes |
| `GET /api/v1/admin/verifications`, `POST /api/v1/admin/verifications/:id` | Student ID queue |
| `GET/POST /api/v1/admin/administrators` | Admins and invitations |
| `PATCH /api/v1/admin/administrators/:id` | Promote or demote a college admin |
| `DELETE /api/v1/admin/invites/:id` | Revoke an invitation |
| `POST /api/v1/admin/invitations/accept` | Set the first password |
| `GET /api/v1/admin/audit` | Scoped audit log |
| `GET/PATCH /api/v1/admin/settings` | Global registration switches |
| `GET /api/v1/admin/health` | Live system checks |
| `GET/DELETE /api/v1/admin/devices`, `DELETE /api/v1/admin/devices/:id` | Remembered browsers |
| `DELETE /api/v1/admin/sessions` | Sign out other sessions |

Every write needs the CSRF token header and a same-origin request, as the rest
of the app already does.

## Deployment steps

1. Apply migrations: `npm run db:migrate`.
2. Set `APP_URL`, `SESSION_SECRET` (32+ chars) and the mail transport.
3. Run the bootstrap command above with `ADMIN_BOOTSTRAP_TOKEN` set.
4. Set `MFA_ENFORCED=true` in production (it defaults on there).
5. Set `SECURITY_ALERT_EMAIL` so high-risk events reach a monitored mailbox.
6. Remove `ADMIN_BOOTSTRAP_TOKEN` from the environment.

## Tests

`npm test` covers the authorization policy, role isolation, the invitation
schema, mass-assignment rejection and the per-role navigation. The database
trigger and the live sign-in flows need a running PostgreSQL instance and are
verified by hand on a deployment.
