const BASE = "http://127.0.0.1:3000";
let failures = 0;

function makeSession() {
  return { jar: new Map() };
}

function cookieHeader(session) {
  return [...session.jar.entries()].map(([key, value]) => `${key}=${value}`).join("; ");
}

function absorb(session, response) {
  for (const raw of response.headers.getSetCookie?.() ?? []) {
    const pair = raw.split(";")[0] ?? "";
    const index = pair.indexOf("=");
    if (index < 1) continue;
    const key = pair.slice(0, index);
    const value = pair.slice(index + 1);
    if (value === "") session.jar.delete(key);
    else session.jar.set(key, value);
  }
}

async function call(session, method, path, body, options = {}) {
  const headers = {
    origin: options.origin ?? BASE,
    "user-agent": "Mozilla/5.0 (Windows NT 10.0) Chrome/131 SecurityTest",
  };
  if (session.jar.size > 0) headers.cookie = cookieHeader(session);
  if (body !== undefined) headers["content-type"] = "application/json";
  if (options.csrf) headers["x-csrf-token"] = options.csrf;

  const response = await fetch(BASE + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: "manual",
  });
  absorb(session, response);
  const text = await response.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {}
  return { status: response.status, json, text, headers: response.headers };
}

function check(name, condition, detail = "") {
  if (condition) console.log(`PASS  ${name}${detail ? ` — ${detail}` : ""}`);
  else {
    failures += 1;
    console.log(`FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

async function csrf(session) {
  const result = await call(session, "GET", "/api/v1/auth/csrf");
  return result.json?.data?.token;
}

async function login(session, role, memberId) {
  return call(
    session,
    "POST",
    "/api/v1/auth/login",
    { role, collegeId: "COL-DEMO26", memberId, password: "Demo#Bridge26" },
    { csrf: await csrf(session) },
  );
}

async function main() {
  const student = makeSession();

  const page = await call(student, "GET", "/login");
  check("GET /login", page.status === 200, `status ${page.status}`);

  const signedIn = await login(student, "STUDENT", "DEMO2026");
  check("login as demo student", signedIn.status === 200, `status ${signedIn.status}`);
  if (signedIn.status !== 200) return;

  const pageHeaders = await call(student, "GET", "/progress");
  check(
    "personal page cache-control",
    pageHeaders.headers.get("cache-control")?.includes("no-store") ?? false,
    pageHeaders.headers.get("cache-control") ?? "missing",
  );
  check(
    "security headers present",
    pageHeaders.headers.get("x-content-type-options") === "nosniff" &&
      pageHeaders.headers.get("x-frame-options") === "DENY" &&
      pageHeaders.headers.get("cross-origin-resource-policy") === "same-origin",
    "nosniff, DENY, same-origin",
  );

  const profile = await call(student, "GET", "/api/v1/student/profile");
  check("GET profile", profile.status === 200, profile.json?.data?.fullName);

  const progress = await call(student, "GET", "/api/v1/student/progress");
  check("GET progress", progress.status === 200, `avg ${progress.json?.data?.averageScore}`);

  const jobs = await call(student, "GET", "/api/v1/student/jobs");
  check("GET jobs", jobs.status === 200 && jobs.json.data.length > 0, `${jobs.json?.data?.length} roles`);

  const bookList = await call(student, "GET", "/api/v1/student/books");
  const borrowable = (bookList.json?.data?.books ?? []).find(
    (book) => book.availableCopies > 0 && !bookList.json.data.borrowed.some((loan) => loan.bookId === book.id),
  );
  if (borrowable) {
    const borrowed = await call(
      student,
      "POST",
      `/api/v1/student/books/${borrowable.id}/borrow`,
      {},
      { csrf: await csrf(student) },
    );
    const returned = await call(
      student,
      "POST",
      `/api/v1/student/books/${borrowable.id}/return`,
      {},
      { csrf: await csrf(student) },
    );
    const twice = await call(
      student,
      "POST",
      `/api/v1/student/books/${borrowable.id}/return`,
      {},
      { csrf: await csrf(student) },
    );
    check("borrow/return with row lock", borrowed.status === 201 && returned.status === 200, `${borrowed.status}/${returned.status}`);
    check("double return rejected", twice.status === 404 || twice.status === 409, `status ${twice.status}`);
  } else {
    check("borrow/return with row lock", false, "no borrowable book");
  }

  const resume = await call(student, "GET", "/api/v1/student/resume");
  const originalProjects = resume.json?.data?.projects ?? [];
  const badLink = await call(
    student,
    "PUT",
    "/api/v1/student/resume",
    {
      headline: resume.json?.data?.headline ?? undefined,
      summary: resume.json?.data?.summary ?? undefined,
      education: resume.json?.data?.education ?? [],
      experience: resume.json?.data?.experience ?? [],
      projects: [{ title: "XSS", link: "javascript:alert(1)" }],
      skills: resume.json?.data?.skills ?? [],
      certificates: resume.json?.data?.certificates ?? [],
    },
    { csrf: await csrf(student) },
  );
  check("javascript: resume link rejected", badLink.status === 422, `status ${badLink.status}`);
  const after = await call(student, "GET", "/api/v1/student/resume");
  check(
    "rejected resume write changed nothing",
    JSON.stringify(after.json?.data?.projects ?? []) === JSON.stringify(originalProjects),
    `${after.json?.data?.projects?.length ?? 0} projects`,
  );

  const noCsrf = await call(student, "POST", "/api/v1/student/jobs/anything/save", {});
  check("mutation without CSRF rejected", noCsrf.status === 403, noCsrf.json?.error?.code);

  const evilOrigin = await call(
    student,
    "POST",
    "/api/v1/student/notifications",
    {},
    { csrf: await csrf(student), origin: "https://evil.example" },
  );
  check("foreign origin rejected", evilOrigin.status === 403, evilOrigin.json?.error?.code);

  const daily = await call(student, "GET", "/api/v1/student/daily-test");
  const questions = daily.json?.data?.questions ?? [];
  const answers = questions.map((question) => ({
    questionId: question.id,
    chosen: question.options?.[0]?.id ?? null,
  }));
  const submitted = await call(
    student,
    "POST",
    "/api/v1/student/daily-test",
    { attemptId: daily.json?.data?.attemptId, durationSec: 480, answers },
    { csrf: await csrf(student) },
  );
  check("daily test submit", submitted.status === 201, `${submitted.json?.data?.score}/${submitted.json?.data?.total}`);
  const replayed = await call(
    student,
    "POST",
    "/api/v1/student/daily-test",
    { attemptId: daily.json?.data?.attemptId, durationSec: 480, answers },
    { csrf: await csrf(student) },
  );
  check("submit replay rejected", replayed.status === 409, replayed.json?.error?.code);

  // ---- privilege separation: staff must not reach the student API
  const staff = makeSession();
  await call(staff, "GET", "/login");
  const staffLogin = await login(staff, "COLLEGE_STAFF", "DEMO-STAFF");
  const staffOnStudentApi = await call(staff, "GET", "/api/v1/student/progress");
  check(
    "staff blocked from student API",
    staffLogin.status === 200 && staffOnStudentApi.status === 403,
    `staff ${staffLogin.status}, api ${staffOnStudentApi.status} ${staffOnStudentApi.json?.error?.code}`,
  );

  // ---- rate limits: search and write buckets must close
  let searchBlockedAt = 0;
  for (let attempt = 1; attempt <= 40; attempt += 1) {
    const response = await call(student, "GET", "/api/v1/student/jobs");
    if (response.status === 429) {
      searchBlockedAt = attempt;
      break;
    }
  }
  check("search rate limit enforced", searchBlockedAt > 0, `429 at request ${searchBlockedAt}`);

  let writeBlockedAt = 0;
  for (let attempt = 1; attempt <= 50; attempt += 1) {
    const token = await csrf(student);
    if (!token) break;
    const response = await call(student, "POST", "/api/v1/student/notifications", {}, { csrf: token });
    if (response.status === 429) {
      writeBlockedAt = attempt;
      break;
    }
  }
  check("write rate limit enforced", writeBlockedAt > 0, `429 at request ${writeBlockedAt}`);

  // ---- signed out
  student.jar.delete("ub.sid");
  const anon = await call(student, "GET", "/api/v1/student/profile");
  check("signed-out request rejected", anon.status === 401, `status ${anon.status}`);
}

main()
  .catch((error) => {
    failures += 1;
    console.error("SECURITY TEST ERROR", error);
  })
  .finally(() => {
    console.log(failures === 0 ? "\nALL CHECKS PASSED" : `\n${failures} CHECK(S) FAILED`);
    process.exitCode = failures === 0 ? 0 : 1;
  });
