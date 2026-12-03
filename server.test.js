const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const vm = require("node:vm");
const { createApplicationServer } = require("./server");

async function startTestServer(t) {
  const server = createApplicationServer({ dbPath: ":memory:" });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => {
    server.close();
    server.database.close();
  });
  return { base: `http://127.0.0.1:${server.address().port}`, server };
}

async function request(base, route, { cookie, method = "GET", body } = {}) {
  const response = await fetch(`${base}${route}`, {
    method,
    headers: {
      ...(cookie ? { Cookie: cookie } : {}),
      ...(body ? { "Content-Type": "application/json" } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await response.json();
  return {
    status: response.status,
    data,
    cookie: response.headers.get("set-cookie")?.split(";")[0]
  };
}

function question(grade, questionIndex) {
  return {
    grade,
    questionIndex,
    section: "Scales (similar motion)",
    keys: ["F#"],
    quality: "minor",
    hands: "both",
    handsLabel: "Hands together",
    articulation: "staccato",
    articulationLabel: "Staccato",
    minorType: "harmonic",
    minorTypeLabel: "Harmonic minor",
    notes: "Starting on F#",
    displayedKey: "F♯ minor",
    variantIndex: -1
  };
}

test("server serves the app and its static assets", async (t) => {
  const { base } = await startTestServer(t);
  const home = await fetch(base);
  assert.equal(home.status, 200);
  assert.match(await home.text(), /Scale Exam Practice/);
  const script = await fetch(`${base}/app.js`);
  assert.equal(script.status, 200);
  assert.match(await script.text(), /\/api\/auth\/login-student/);
});

test("the app falls back to visitor-only mode when the account API is unavailable", async () => {
  const appElement = {
    innerHTML: "",
    addEventListener() {},
    focus() {}
  };
  const context = {
    document: { querySelector: () => appElement },
    fetch: async () => { throw new TypeError("API not available"); },
    window: {},
    console
  };
  vm.runInNewContext(readFileSync(require.resolve("./app"), "utf8"), context);
  await new Promise((resolve) => setImmediate(resolve));

  assert.match(appElement.innerHTML, /GitHub Pages version runs in visitor mode/);
  assert.doesNotMatch(appElement.innerHTML, /Teacher \/ student sign in/);
  assert.equal((appElement.innerHTML.match(/data-grade="/g) || []).length, 8);
});

test("multi-key questions randomize articulation and minor form for each key", async () => {
  const appElement = {
    innerHTML: "",
    addEventListener() {},
    focus() {}
  };
  const context = {
    document: { querySelector: () => appElement },
    fetch: async () => { throw new TypeError("API not available"); },
    window: {},
    console
  };
  vm.runInNewContext(readFileSync(require.resolve("./app"), "utf8"), context);
  await new Promise((resolve) => setImmediate(resolve));

  const result = JSON.parse(JSON.stringify(vm.runInNewContext(`(() => {
    const originalRandom = Math.random;
    const values = [0.4, 0.99, 0.99, 0, 0];
    Math.random = () => values.shift() ?? 0;
    try {
      const pick = randomPick(EXAMS[6][1]);
      state.grade = 6;
      state.picks = Array(10).fill(null);
      state.picks[1] = pick;
      const snapshot = snapshotQuestion(1);
      const restored = pickFromSnapshot(EXAMS[6][1], snapshot);
      const legacyRestored = pickFromSnapshot(EXAMS[6][1], {
        keys: ["D", "B"],
        variantIndex: -1,
        hands: "both",
        articulation: "staccato",
        minorType: "melodic"
      });
      return {
        summary: questionSummary(EXAMS[6][1], pick, false),
        subQuestions: snapshot.subQuestions,
        restoredSummary: questionSummary(EXAMS[6][1], restored, false),
        legacySummary: questionSummary(EXAMS[6][1], legacyRestored, false),
        selectionBoxes: EXAMS[6].map((question, index) =>
          fieldsMarkup(index, question, randomPick(question)).includes("subquestion-fields"))
      };
    } finally {
      Math.random = originalRandom;
    }
  })()`, context)));

  assert.match(result.summary, /^D minor · Staccato .* Melodic minor; B minor · Legato .* Harmonic minor$/);
  assert.deepEqual(result.subQuestions.map(({ key, articulation, minorType }) =>
    [key, articulation, minorType]), [
    ["D", "staccato", "melodic"],
    ["B", "legato", "harmonic"]
  ]);
  assert.equal(result.restoredSummary, result.summary);
  assert.match(result.legacySummary, /D minor · Staccato .* Melodic minor; B minor · Staccato .* Melodic minor/);
  assert.deepEqual(result.selectionBoxes, [true, true, false, false, false, false, false, false, false, false]);
});

test("teacher passwords accept a minimum length of four characters", async (t) => {
  const { base } = await startTestServer(t);
  const accepted = await request(base, "/api/auth/register", {
    method: "POST",
    body: { username: "short_password", password: "test" }
  });
  assert.equal(accepted.status, 201);

  const rejected = await request(base, "/api/auth/register", {
    method: "POST",
    body: { username: "too_short", password: "abc" }
  });
  assert.equal(rejected.status, 400);
});

test("teachers create private student codes and save partial and finished exam records once", async (t) => {
  const { base, server } = await startTestServer(t);
  const teacherLogin = await request(base, "/api/auth/register", {
    method: "POST",
    body: { username: "teacher_one", password: "a-secure-password" }
  });
  assert.equal(teacherLogin.status, 201);
  const teacherCookie = teacherLogin.cookie;

  const created = await request(base, "/api/students", {
    method: "POST",
    cookie: teacherCookie,
    body: { name: "Student One" }
  });
  assert.equal(created.status, 201);
  assert.equal(created.data.accessCode.length, 12);
  const studentList = await request(base, "/api/students", { cookie: teacherCookie });
  assert.equal(studentList.data.students[0].accessCode, created.data.accessCode);
  const storedCode = server.database.prepare("SELECT access_code_hash FROM students WHERE id = ?")
    .get(created.data.student.id).access_code_hash;
  assert.notEqual(storedCode, created.data.accessCode);

  const studentLogin = await request(base, "/api/auth/login-student", {
    method: "POST",
    body: { accessCode: created.data.accessCode }
  });
  assert.equal(studentLogin.status, 200);
  const studentCookie = studentLogin.cookie;
  const studentId = created.data.student.id;

  const profile = await request(base, "/api/student/profile", {
    method: "PATCH",
    cookie: studentCookie,
    body: { name: "Updated Student" }
  });
  assert.equal(profile.data.user.name, "Updated Student");

  const attempt = await request(base, "/api/attempts", {
    method: "POST",
    cookie: studentCookie,
    body: { grade: 3 }
  });
  assert.equal(attempt.status, 201);
  const attemptId = attempt.data.attemptId;

  const partial = await request(base, `/api/attempts/${attemptId}/questions`, {
    method: "PUT",
    cookie: studentCookie,
    body: { questionIndex: 0, question: question(3, 0), markedDone: true }
  });
  assert.equal(partial.status, 200);

  const partialRecords = await request(base, "/api/records", { cookie: studentCookie });
  assert.equal(partialRecords.data.attempts.length, 1);
  assert.equal(partialRecords.data.attempts[0].items.length, 1);
  assert.equal(partialRecords.data.attempts[0].items[0].question.notes, "Starting on F#");

  const allQuestions = Array.from({ length: 10 }, (_, index) => question(3, index));
  const finished = await request(base, `/api/attempts/${attemptId}/finish`, {
    method: "POST",
    cookie: studentCookie,
    body: { questions: allQuestions }
  });
  assert.equal(finished.status, 200);
  const duplicateFinish = await request(base, `/api/attempts/${attemptId}/finish`, {
    method: "POST",
    cookie: studentCookie,
    body: { questions: allQuestions }
  });
  assert.equal(duplicateFinish.status, 200);
  assert.equal(duplicateFinish.data.alreadyCompleted, true);

  const records = await request(base, `/api/records?studentId=${studentId}`, { cookie: teacherCookie });
  assert.equal(records.data.attempts.length, 1);
  assert.equal(records.data.attempts[0].items.length, 10);
  assert.equal(records.data.attempts[0].items[0].markedDone, true);
  assert.ok(records.data.attempts[0].completedAt);
});

test("teacher access is limited to owned student profiles and records", async (t) => {
  const { base } = await startTestServer(t);
  const first = await request(base, "/api/auth/register", {
    method: "POST",
    body: { username: "teacher_first", password: "a-secure-password" }
  });
  const second = await request(base, "/api/auth/register", {
    method: "POST",
    body: { username: "teacher_second", password: "another-secure-password" }
  });
  const student = await request(base, "/api/students", {
    method: "POST",
    cookie: first.cookie,
    body: { name: "Private Student" }
  });
  const hidden = await request(base, `/api/records?studentId=${student.data.student.id}`, {
    cookie: second.cookie
  });
  assert.equal(hidden.status, 400);
  const badCode = await request(base, "/api/auth/login-student", {
    method: "POST",
    body: { accessCode: "not-a-valid-code" }
  });
  assert.equal(badCode.status, 401);
});

test("finishing with changed settings does not keep the old done marker", async (t) => {
  const { base } = await startTestServer(t);
  const teacher = await request(base, "/api/auth/register", {
    method: "POST",
    body: { username: "teacher_change", password: "a-secure-password" }
  });
  const student = await request(base, "/api/students", {
    method: "POST",
    cookie: teacher.cookie,
    body: { name: "Changing Student" }
  });
  const login = await request(base, "/api/auth/login-student", {
    method: "POST",
    body: { accessCode: student.data.accessCode }
  });
  const attempt = await request(base, "/api/attempts", {
    method: "POST",
    cookie: login.cookie,
    body: { grade: 3 }
  });
  await request(base, `/api/attempts/${attempt.data.attemptId}/questions`, {
    method: "PUT",
    cookie: login.cookie,
    body: { questionIndex: 0, question: question(3, 0), markedDone: true }
  });
  const changedQuestion = { ...question(3, 0), keys: ["G"], displayedKey: "G minor" };
  const questions = Array.from({ length: 10 }, (_, index) =>
    index === 0 ? changedQuestion : question(3, index));
  await request(base, `/api/attempts/${attempt.data.attemptId}/finish`, {
    method: "POST",
    cookie: login.cookie,
    body: { questions }
  });
  const records = await request(base, "/api/records", { cookie: login.cookie });
  assert.equal(records.data.attempts[0].items[0].question.displayedKey, "G minor");
  assert.equal(records.data.attempts[0].items[0].markedDone, false);
});

test("deleting a student invalidates their sessions before a profile id can be reused", async (t) => {
  const { base } = await startTestServer(t);
  const teacher = await request(base, "/api/auth/register", {
    method: "POST",
    body: { username: "teacher_delete", password: "a-secure-password" }
  });
  const firstStudent = await request(base, "/api/students", {
    method: "POST",
    cookie: teacher.cookie,
    body: { name: "First student" }
  });
  const studentSession = await request(base, "/api/auth/login-student", {
    method: "POST",
    body: { accessCode: firstStudent.data.accessCode }
  });
  const deletion = await request(base, `/api/students/${firstStudent.data.student.id}`, {
    method: "DELETE",
    cookie: teacher.cookie
  });
  assert.equal(deletion.status, 200);
  const replacement = await request(base, "/api/students", {
    method: "POST",
    cookie: teacher.cookie,
    body: { name: "Replacement student" }
  });
  assert.equal(replacement.data.student.id, firstStudent.data.student.id);
  const oldSession = await request(base, "/api/me", { cookie: studentSession.cookie });
  assert.equal(oldSession.data.user, null);
});


