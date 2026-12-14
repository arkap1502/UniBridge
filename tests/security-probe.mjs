import { createHmac, randomUUID } from "node:crypto";

const BASE = "http://127.0.0.1:3000";
const results = [];
function record(name, ok, detail) {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${name} :: ${detail}`);
}

function newJar() {
  const jar = new Map();
  return {
    jar,
    cookie() {
      return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
    },
    store(response) {
      for (const line of response.headers.getSetCookie?.() ?? []) {
        const [pair] = line.split(";");
        const i = pair.indexOf("=");
        jar.set(pair.slice(0, i), pair.slice(i + 1));
      }
    },
  };
}

async function call(session, path, { method = "GET", body, csrf = true, headers = {} } = {}) {
  if (method !== "GET" && csrf) {
    if (!session.token) {
      const r = await fetch(`${BASE}/api/v1/auth/csrf`, { headers: { cookie: session.cookie() } });
      session.store(r);
      const payload = await r.json();
      session.token = payload?.data?.token;
    }
  }
  const h = { origin: BASE, cookie: session.cookie(), ...headers };
  if (body !== undefined) h["content-type"] = "application/json";
  if (method !== "GET" && csrf) h["x-csrf-token"] = session.token;
  const response = await fetch(`${BASE}${path}`, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
    headers: h,
    redirect: "manual",
  });
  session.store(response);
  const text = await response.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {}
  return { status: response.status, json, text, headers: response.headers };
}

async function login(session, body) {
  return call(session, "/api/v1/auth/login", { method: "POST", body });
}

function b32decode(input) {
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = 0,
    value = 0;
  const out = [];
  for (const c of input) {
    const i = A.indexOf(c);
    if (i < 0) continue;
    value = (value << 5) | i;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

function totp(secret, offsetSteps = 0) {
  const counter = Math.floor(Date.now() / 30000) + offsetSteps;
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const digest = createHmac("sha1", b32decode(secret)).update(buf).digest();
  const offset = digest[digest.length - 1] & 0xf;
  const bin = digest.readUInt32BE(offset) & 0x7fffffff;
  return String(bin % 1000000).padStart(6, "0");
}

// ---------------------------------------------------------------- headers
{
  const r = await fetch(`${BASE}/login`);
  const csp = r.headers.get("content-security-policy") ?? "";
  record(
    "security headers",
    ["default-src 'self'", "nonce-", "frame-ancestors 'none'"].every((p) => csp.includes(p)) &&
      r.headers.get("x-content-type-options") === "nosniff" &&
      r.headers.get("x-frame-options") === "DENY" &&
      r.headers.get("referrer-policy") === "strict-origin-when-cross-origin" &&
      (r.headers.get("permissions-policy") ?? "").includes("camera=()"),
    `csp=${csp.slice(0, 60)}… nosniff=${r.headers.get("x-content-type-options")}`,
  );
}

// ------------------------------------------------------------ unauthenticated
{
  const anon = newJar();
  const r = await call(anon, "/api/v1/student/profile");
  record("anonymous student API is rejected", r.status === 401, `status ${r.status}`);
  const csrfAttempt = await call(anon, "/api/v1/student/resume", { method: "PUT", body: {} });
  record("anonymous write is rejected", [401, 403].includes(csrfAttempt.status), `status ${csrfAttempt.status}`);
}

// ------------------------------------------------------------------- login
const student = newJar();
for (let i = 0; i < 5; i += 1) {
  const r = await login(student, {
    role: "STUDENT",
    collegeId: "COL-7K2M9X",
    memberId: "2024CS0147",
    password: `Wrong#Pass${i}`,
  });
  if (r.status !== 401) record("wrong password rejected", false, `attempt ${i + 1} status ${r.status}`);
}
record("wrong passwords answer 401", true, "5 attempts rejected");

const afterFailures = await login(student, {
  role: "STUDENT",
  collegeId: "COL-7K2M9X",
  memberId: "2024CS0147",
  password: "UniBridge#2026",
});
record(
  "correct password still works after 5 failures (no account lockout)",
  afterFailures.status === 200 && afterFailures.json?.data?.mfaRequired === false,
  `status ${afterFailures.status}`,
);

const firstSid = student.jar.get("ub.sid");

// session rotation on the next login
const rotated = await login(student, {
  role: "STUDENT",
  collegeId: "COL-7K2M9X",
  memberId: "2024CS0147",
  password: "UniBridge#2026",
});
const secondSid = student.jar.get("ub.sid");
{
  const replay = newJar();
  replay.jar.set("ub.sid", firstSid);
  const r = await call(replay, "/api/v1/student/profile");
  record(
    "session rotates at login and the old cookie dies",
    rotated.status === 200 && firstSid !== secondSid && r.status === 401,
    `old cookie status ${r.status}`,
  );
}

// -------------------------------------------------------------------- CSRF
{
  const r = await call(student, `/api/v1/student/applications/${randomUUID()}/withdraw`, {
    method: "POST",
    csrf: false,
  });
  record(
    "write without CSRF token is blocked",
    r.status === 403 && r.json?.error?.code === "CSRF_INVALID",
    `${r.status} ${r.json?.error?.code}`,
  );
}

// -------------------------------------------------------------------- IDOR
{
  const r = await call(student, `/api/v1/student/applications/${randomUUID()}/withdraw`, {
    method: "POST",
  });
  record("student cannot withdraw an unknown application", r.status === 404, `status ${r.status}`);
}

// --------------------------------------------------------------- role walls
{
  const r = await call(student, "/api/v1/college/announcements", {
    method: "POST",
    body: { title: "x", body: "y" },
  });
  record("student cannot write college data", r.status === 403 && r.json?.error?.code === "COLLEGE_ONLY", `${r.status} ${r.json?.error?.code}`);
}

const staff = newJar();
const staffLogin = await login(staff, {
  role: "COLLEGE_STAFF",
  collegeId: "COL-7K2M9X",
  memberId: "EMP-1042",
  password: "Placement#2026",
});
record("staff login works", staffLogin.status === 200, `status ${staffLogin.status}`);
{
  const r = await call(staff, "/api/v1/student/profile");
  record("staff cannot read student area", r.status === 403 && r.json?.error?.code === "STUDENT_ONLY", `${r.status} ${r.json?.error?.code}`);
  const idor = await call(staff, `/api/v1/college/applications/${randomUUID()}`, {
    method: "PATCH",
    body: { status: "OFFERED" },
  });
  record("staff cannot change an application outside their college", idor.status === 404, `status ${idor.status}`);
  const roster = await call(staff, "/api/v1/college/students?page=1");
  record("staff roster works inside the college", roster.status === 200, `status ${roster.status}`);
}

// ------------------------------------------------------------ registration
{
  const anon = newJar();
  const r = await call(anon, "/api/v1/auth/register/student", {
    method: "POST",
    body: {
      fullName: "Probe Student",
      collegeId: "ZZ-NOT-REAL",
      studentId: "PROBE-001",
      department: "Computer Science",
      course: "B.Tech",
      yearOfStudy: 2,
      email: "probe1@example.edu",
      phone: "9876543210",
      password: "Probe#Password2026",
      confirmPassword: "Probe#Password2026",
    },
  });
  record(
    "registration refuses an unapproved College ID",
    r.status === 422 && r.json?.error?.details?.[0]?.field === "collegeId",
    `${r.status} ${r.json?.error?.details?.[0]?.message ?? ""}`,
  );
}

{
  const anon = newJar();
  const r = await call(anon, "/api/v1/auth/register/student", {
    method: "POST",
    body: {
      fullName: "Duplicate Probe",
      collegeId: "COL-7K2M9X",
      studentId: "2024CS0147",
      department: "Computer Science",
      course: "B.Tech",
      yearOfStudy: 2,
      email: "probe2@example.edu",
      phone: "9876543210",
      password: "Probe#Password2026",
      confirmPassword: "Probe#Password2026",
    },
  });
  const leaks = /already|exists|registered/i.test(r.text);
  record(
    "duplicate Student ID gives the ordinary answer, no leak",
    r.status === 201 && !leaks && r.json?.data?.devVerificationUrl === null,
    `${r.status} leak=${leaks}`,
  );
}

// -------------------------------------------------------------------- MFA
{
  const setup = await call(student, "/api/v1/auth/mfa/setup", { method: "POST", body: {} });
  const secret = setup.json?.data?.secret;
  record("MFA setup returns a 32-character base32 key", setup.status === 200 && secret?.length === 32, `${setup.status} len=${secret?.length ?? 0}`);

  const enable = await call(student, "/api/v1/auth/mfa/enable", {
    method: "POST",
    body: { code: totp(secret) },
  });
  record("MFA turns on with one valid code", enable.status === 200 && enable.json?.data?.recoveryCodes?.length === 8, `${enable.status}`);

  await call(student, "/api/v1/auth/logout", { method: "POST", body: {} });
  const mfaLogin = await login(student, {
    role: "STUDENT",
    collegeId: "COL-7K2M9X",
    memberId: "2024CS0147",
    password: "UniBridge#2026",
  });
  record(
    "enrolled account gets a second step, not a session",
    mfaLogin.status === 200 && mfaLogin.json?.data?.mfaRequired === true && !student.jar.get("ub.sid"),
    `status ${mfaLogin.status} mfa=${mfaLogin.json?.data?.mfaRequired}`,
  );

  const challenge = mfaLogin.json?.data?.challengeToken;
  const badCode = await call(student, "/api/v1/auth/mfa/verify", {
    method: "POST",
    body: { challengeToken: challenge, code: "000000" },
  });
  record(
    "wrong second factor is rejected",
    badCode.status === 401 || badCode.status === 403,
    `${badCode.status} ${badCode.json?.error?.code}`,
  );

  const verify = await call(student, "/api/v1/auth/mfa/verify", {
    method: "POST",
    body: { challengeToken: challenge, code: totp(secret) },
  });
  const afterVerify = await call(student, "/api/v1/student/profile");
  record(
    "correct second factor opens the session",
    verify.status === 200 && afterVerify.status === 200,
    `${verify.status}/${afterVerify.status}`,
  );

  // The ticket is a bearer value, so it must work exactly once. A fresh cookie
  // jar proves the check does not depend on already holding the session, and the
  // next time step isolates the ticket check from the TOTP one-time claim.
  const attacker = newJar();
  const reused = await call(attacker, "/api/v1/auth/mfa/verify", {
    method: "POST",
    body: { challengeToken: challenge, code: totp(secret, 1) },
  });
  record(
    "a used sign-in ticket cannot be replayed",
    reused.status === 401 && reused.json?.error?.code === "MFA_CHALLENGE_USED",
    `${reused.status} ${reused.json?.error?.code}`,
  );
  const noSession = await call(attacker, "/api/v1/student/profile");
  record(
    "the replayed ticket opened no session",
    noSession.status === 401,
    `status ${noSession.status}`,
  );

  const disable = await call(student, "/api/v1/auth/mfa/disable", {
    method: "POST",
    body: { password: "UniBridge#2026", code: totp(secret) },
  });
  record("MFA can be turned off with password and code", disable.status === 200, `${disable.status}`);
}

const failed = results.filter((row) => !row.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
if (failed.length) process.exitCode = 1;
