# Email delivery (Gmail SMTP)

UniBridge sends three required messages:

- email verification after a student or college registers;
- a fresh verification link on request;
- a password reset link.

It also sends courtesy messages: a password-changed notice, a sign-up attempt
notice and admin invitations. A courtesy failure is logged and does not break
the request. A required failure is reported to the person as a failure.

## Why it was not working

1. `src/lib/mailer.ts` caught every delivery error and only printed it. The API
   then answered "check your email", so a failed send looked like a success.
2. `SMTP_USER` and `SMTP_PASS` were empty, so Gmail refused the login.
3. The SMTP transport had no host check, no login check and no timeout, so a
   misconfiguration could also hang a request.

## What changed

- The mailer throws `MailDeliveryError` and logs the provider code and reply to
  the server log only. The recipient is masked as `***@domain`.
- `resolveMailConfig()` decides whether the deployment can send at all.
- A request that needs mail answers `503 MAIL_NOT_CONFIGURED` before an account
  or link is created when mail is not set up.
- A provider failure during a resend or a password reset answers
  `502 EMAIL_DELIVERY_FAILED`, not a false success.
- Registration keeps the new account when only the send fails and returns
  `emailSent: false`; the screen shows a warning with a resend link.
- A staff invite or an admin invite is rolled back when its email cannot be sent.
- Tokens are unchanged: 32 random bytes, only the SHA-256 hash is stored,
  single use, expire in 30 minutes (72 hours for admin invites), and rate
  limited by address and by email.

## Local setup

1. Use a dedicated Gmail account. Turn on 2-Step Verification.
2. Create an App Password: https://myaccount.google.com/apppasswords
3. Put these lines in `.env`:

```bash
APP_URL="http://localhost:3000"
MAIL_TRANSPORT="smtp"
MAIL_FROM="UniBridge <you@gmail.com>"
EMAIL_FROM="UniBridge <you@gmail.com>"
SMTP_HOST="smtp.gmail.com"
SMTP_PORT="465"
SMTP_SECURE="true"
SMTP_USER="you@gmail.com"
SMTP_PASS="your-16-character-app-password"
```

`MAIL_FROM` is the sender. `EMAIL_FROM` is accepted as an alias. A value that
still contains the text `SMTP_USER` is replaced with the `SMTP_USER` address.

4. Test the login and one real message:

```bash
npm run mail:test -- you@gmail.com
```

Exit code 1 means the provider refused the login or the message, so the app
would fail too. The command prints no password.

5. Register a real account, confirm the email, then use **Forgot password** and
   confirm both messages arrive.

Without mail credentials, set `MAIL_TRANSPORT="console"` for local work. The
server log then prints each message and its link. This never delivers mail and
is refused in production.

## Vercel setup

Project → Settings → Environment Variables. Add for Production, and for Preview
if you use it:

| Name | Value |
|------|-------|
| `APP_URL` | `https://uni-bridge-psi.vercel.app` |
| `MAIL_TRANSPORT` | `smtp` |
| `MAIL_FROM` | `UniBridge <you@gmail.com>` |
| `EMAIL_FROM` | `UniBridge <you@gmail.com>` |
| `SMTP_HOST` | `smtp.gmail.com` |
| `SMTP_PORT` | `465` |
| `SMTP_SECURE` | `true` |
| `SMTP_USER` | the Gmail address |
| `SMTP_PASS` | the App Password |

`SMTP_PASS` and `SESSION_SECRET` are secrets. Mark them as sensitive. Redeploy
after a change: a running deployment keeps the old values.

## Troubleshooting

| Error from `mail:test` | Cause | Fix |
|---|---|---|
| `535-5.7.8 Username and Password not accepted` | The App Password is wrong, was revoked, or belongs to another account | Create a new App Password while signed in to the `SMTP_USER` account, paste it in `SMTP_PASS`, then run `mail:test` again |
| `534-5.7.9 Application-specific password required` | 2-Step Verification is off, so App Passwords do not exist yet | Turn on 2-Step Verification, then create the App Password |
| `EAUTH` with `Invalid login` | `SMTP_USER` is not the full Gmail address | Use `you@gmail.com` |
| `ETIMEDOUT` / `ENOTFOUND` | Wrong host or port, or a network blocks 465 | Use `smtp.gmail.com` and `465` with `SMTP_SECURE=true`, or port `587` with `SMTP_SECURE=false` |

`535` is a Google-side rejection. No code change can fix it: the address and
App Password must match, and the password must be current.

## Limits and risks

- A personal Gmail account can send about 500 messages a day. Automated mail can
  be filtered or rate limited.
- Google may block a sign-in from a new region or a server address. The App
  Password must belong to the same account as `SMTP_USER`.
- Using one Gmail account for all mail means sender reputation and account
  suspension are shared. This is a temporary, low-volume setup.
- For a real college platform, use a transactional provider on a verified
  domain: Resend, Amazon SES, Postmark or Google Workspace SMTP relay. The app
  supports Resend already: set `MAIL_TRANSPORT=resend` and `RESEND_API_KEY`.
