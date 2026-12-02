const {
  createHash, randomBytes, scryptSync, timingSafeEqual, randomUUID
} = require("node:crypto");
const { chmodSync, closeSync, createReadStream, mkdirSync, openSync } = require("node:fs");
const { createServer } = require("node:http");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");

const ROOT = __dirname;
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 14;
const SCRYPT_OPTIONS = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const GRADES = new Set([3, 5, 6]);
const QUESTION_COUNTS = { 3: 10, 5: 8, 6: 10 };
const STATIC_FILES = {
  "/": ["index.html", "text/html; charset=utf-8"],
  "/index.html": ["index.html", "text/html; charset=utf-8"],
  "/app.js": ["app.js", "text/javascript; charset=utf-8"],
  "/styles.css": ["styles.css", "text/css; charset=utf-8"]
};

function hash(value) {
  return createHash("sha256").update(value).digest("hex");
}

function sendJson(response, status, value) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });
  response.end(JSON.stringify(value));
}

function fail(message, status = 400) {
  return Object.assign(new Error(message), { status });
}

function parseCookies(header = "") {
  return Object.fromEntries(header.split(";").map((part) => {
    const separator = part.indexOf("=");
    return separator < 0 ? ["", ""] : [part.slice(0, separator).trim(), part.slice(separator + 1).trim()];
  }));
}

function initializeDatabase(db) {
  db.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS teachers (
      id INTEGER PRIMARY KEY,
      username TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_salt TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS students (
      id INTEGER PRIMARY KEY,
      teacher_id INTEGER NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      access_code_hash TEXT NOT NULL UNIQUE,
      access_code TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      role TEXT NOT NULL CHECK (role IN ('teacher', 'student')),
      user_id INTEGER NOT NULL,
      expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS attempts (
      id TEXT PRIMARY KEY,
      student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      grade INTEGER NOT NULL CHECK (grade IN (3, 5, 6)),
      started_at TEXT NOT NULL DEFAULT (datetime('now')),
      completed_at TEXT
    );
    CREATE TABLE IF NOT EXISTS attempt_items (
      attempt_id TEXT NOT NULL REFERENCES attempts(id) ON DELETE CASCADE,
      question_index INTEGER NOT NULL CHECK (question_index >= 0),
      question_json TEXT NOT NULL,
      marked_done INTEGER NOT NULL DEFAULT 0 CHECK (marked_done IN (0, 1)),
      PRIMARY KEY (attempt_id, question_index)
    );
    CREATE INDEX IF NOT EXISTS idx_students_teacher ON students(teacher_id);
    CREATE INDEX IF NOT EXISTS idx_attempts_student ON attempts(student_id, started_at DESC);
  `);

  const studentColumns = db.prepare("PRAGMA table_info(students)").all();
  if (!studentColumns.some((column) => column.name === "access_code")) {
    db.exec("ALTER TABLE students ADD COLUMN access_code TEXT");
  }
  const studentsWithoutCode = db.prepare(
    "SELECT id FROM students WHERE access_code IS NULL OR access_code = ''"
  ).all();
  const saveCode = db.prepare(
    "UPDATE students SET access_code = ?, access_code_hash = ? WHERE id = ?"
  );
  for (const student of studentsWithoutCode) {
    let accessCode;
    while (true) {
      accessCode = randomBytes(9).toString("base64url").slice(0, 12);
      const used = db.prepare("SELECT id FROM students WHERE access_code = ?").get(accessCode);
      if (!used) break;
    }
    saveCode.run(accessCode, hash(accessCode), student.id);
  }
}

function createApplicationServer({ dbPath = path.join(ROOT, "data", "records.sqlite") } = {}) {
  if (dbPath !== ":memory:") {
    mkdirSync(path.dirname(dbPath), { recursive: true, mode: 0o700 });
    const descriptor = openSync(dbPath, "a", 0o600);
    closeSync(descriptor);
    chmodSync(dbPath, 0o600);
  }
  const db = new DatabaseSync(dbPath);
  initializeDatabase(db);

  function authFor(request) {
    const token = parseCookies(request.headers.cookie).abrsm_session;
    if (!token) return null;
    const tokenHash = hash(token);
    const session = db.prepare("SELECT role, user_id, expires_at FROM sessions WHERE token_hash = ?")
      .get(tokenHash);
    if (!session) return null;
    if (session.expires_at <= Math.floor(Date.now() / 1000)) {
      db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(tokenHash);
      return null;
    }
    if (session.role === "teacher") {
      const teacher = db.prepare("SELECT id, username FROM teachers WHERE id = ?").get(session.user_id);
      return teacher && { role: "teacher", id: teacher.id, username: teacher.username };
    }
    const student = db.prepare("SELECT id, name FROM students WHERE id = ?").get(session.user_id);
    return student && { role: "student", id: student.id, name: student.name };
  }

  function createSession(response, role, userId) {
    const token = randomBytes(32).toString("base64url");
    const expiresAt = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
    db.prepare("INSERT INTO sessions (token_hash, role, user_id, expires_at) VALUES (?, ?, ?, ?)")
      .run(hash(token), role, userId, expiresAt);
    const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
    response.setHeader("Set-Cookie",
      `abrsm_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_TTL_SECONDS}${secure}`);
  }

  function requireRole(auth, role) {
    if (auth?.role !== role) throw fail(`Please sign in as a ${role} to do that.`, 401);
  }

  function ownedAttempt(auth, attemptId) {
    const attempt = db.prepare(`
      SELECT attempts.id, attempts.student_id, attempts.grade, attempts.completed_at
      FROM attempts JOIN students ON students.id = attempts.student_id
      WHERE attempts.id = ?
        AND ((? = 'student' AND students.id = ?) OR (? = 'teacher' AND students.teacher_id = ?))
    `).get(attemptId, auth.role, auth.id, auth.role, auth.id);
    if (!attempt) throw fail("Exam session not found.", 404);
    return attempt;
  }

  async function bodyJson(request) {
    let raw = "";
    for await (const chunk of request) {
      raw += chunk;
      if (raw.length > 64 * 1024) throw fail("Request body is too large.", 413);
    }
    if (!raw) return {};
    try {
      return JSON.parse(raw);
    } catch {
      throw fail("Request body must be valid JSON.");
    }
  }

  function checkOrigin(request) {
    if (!request.headers.origin) return;
    let origin;
    try {
      origin = new URL(request.headers.origin);
    } catch {
      throw fail("Invalid request origin.", 403);
    }
    if (origin.host !== request.headers.host) throw fail("Cross-origin requests are not allowed.", 403);
  }

  function validateQuestion(question, grade, index) {
    if (!question || typeof question !== "object" || Array.isArray(question)
        || question.grade !== grade || question.questionIndex !== index
        || typeof question.section !== "string" || !question.section
        || !Array.isArray(question.keys) || !question.keys.every((key) => typeof key === "string")
        || typeof question.quality !== "string" || typeof question.hands !== "string"
        || typeof question.articulation !== "string" || typeof question.notes !== "string"
        || typeof question.minorType !== "string" || typeof question.displayedKey !== "string"
        || !Number.isInteger(question.variantIndex)) {
      throw fail("Question settings are incomplete or invalid.");
    }
  }

  async function handleApi(request, response, url) {
    const route = url.pathname;
    if (request.method === "GET" && route === "/api/me") {
      sendJson(response, 200, { user: authFor(request) });
      return;
    }
    if (request.method !== "GET") checkOrigin(request);
    const auth = authFor(request);

    if (request.method === "POST" && route === "/api/auth/register") {
      const input = await bodyJson(request);
      const username = typeof input.username === "string" ? input.username.trim() : "";
      const password = typeof input.password === "string" ? input.password : "";
      if (!/^[a-zA-Z0-9_-]{3,32}$/.test(username)) {
        throw fail("Username must be 3–32 letters, numbers, underscores, or hyphens.");
      }
      if (password.length < 4 || password.length > 128) {
        throw fail("Password must be between 4 and 128 characters.");
      }
      const salt = randomBytes(16);
      const passwordHash = scryptSync(password, salt, 64, SCRYPT_OPTIONS);
      try {
        const result = db.prepare("INSERT INTO teachers (username, password_salt, password_hash) VALUES (?, ?, ?)")
          .run(username, salt.toString("hex"), passwordHash.toString("hex"));
        createSession(response, "teacher", Number(result.lastInsertRowid));
        sendJson(response, 201, { user: { role: "teacher", id: Number(result.lastInsertRowid), username } });
      } catch (error) {
        if (error.code === "SQLITE_CONSTRAINT_UNIQUE") throw fail("That username is already registered.", 409);
        throw error;
      }
      return;
    }

    if (request.method === "POST" && route === "/api/auth/login-teacher") {
      const input = await bodyJson(request);
      const username = typeof input.username === "string" ? input.username.trim() : "";
      const password = typeof input.password === "string" ? input.password : "";
      const teacher = db.prepare("SELECT id, username, password_salt, password_hash FROM teachers WHERE username = ?")
        .get(username);
      const salt = teacher ? Buffer.from(teacher.password_salt, "hex") : Buffer.alloc(16);
      const expected = teacher ? Buffer.from(teacher.password_hash, "hex") : Buffer.alloc(64);
      const actual = scryptSync(password, salt, 64, SCRYPT_OPTIONS);
      if (!teacher || !timingSafeEqual(expected, actual)) throw fail("Username or password is incorrect.", 401);
      createSession(response, "teacher", teacher.id);
      sendJson(response, 200, { user: { role: "teacher", id: teacher.id, username: teacher.username } });
      return;
    }

    if (request.method === "POST" && route === "/api/auth/login-student") {
      const input = await bodyJson(request);
      const accessCode = typeof input.accessCode === "string" ? input.accessCode.trim() : "";
      const student = db.prepare("SELECT id, name FROM students WHERE access_code_hash = ?").get(hash(accessCode));
      if (!student) throw fail("That access code is not valid.", 401);
      createSession(response, "student", student.id);
      sendJson(response, 200, { user: { role: "student", id: student.id, name: student.name } });
      return;
    }

    if (request.method === "POST" && route === "/api/auth/logout") {
      const token = parseCookies(request.headers.cookie).abrsm_session;
      if (token) db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(hash(token));
      response.setHeader("Set-Cookie", "abrsm_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0");
      sendJson(response, 200, { ok: true });
      return;
    }

    if (!auth) throw fail("Please sign in to continue.", 401);

    if (request.method === "GET" && route === "/api/students") {
      requireRole(auth, "teacher");
      const students = db.prepare(`
        SELECT id, name, access_code AS accessCode, created_at AS createdAt FROM students
        WHERE teacher_id = ? ORDER BY name COLLATE NOCASE
      `).all(auth.id);
      sendJson(response, 200, { students });
      return;
    }

    if (request.method === "POST" && route === "/api/students") {
      requireRole(auth, "teacher");
      const input = await bodyJson(request);
      const name = typeof input.name === "string" ? input.name.trim() : "";
      if (!name || name.length > 80) throw fail("Student name must be between 1 and 80 characters.");
      let accessCode;
      while (true) {
        accessCode = randomBytes(9).toString("base64url").slice(0, 12);
        const used = db.prepare("SELECT id FROM students WHERE access_code_hash = ?")
          .get(hash(accessCode));
        if (!used) break;
      }
      const result = db.prepare(`
        INSERT INTO students (teacher_id, name, access_code_hash, access_code)
        VALUES (?, ?, ?, ?)
      `).run(auth.id, name, hash(accessCode), accessCode);
      sendJson(response, 201, { student: { id: Number(result.lastInsertRowid), name }, accessCode });
      return;
    }

    const studentDelete = route.match(/^\/api\/students\/(\d+)$/);
    if (request.method === "DELETE" && studentDelete) {
      requireRole(auth, "teacher");
      const studentId = Number(studentDelete[1]);
      db.exec("BEGIN");
      try {
        db.prepare("DELETE FROM sessions WHERE role = 'student' AND user_id = ?").run(studentId);
        const result = db.prepare("DELETE FROM students WHERE id = ? AND teacher_id = ?")
          .run(studentId, auth.id);
        if (!result.changes) throw fail("Student profile not found.", 404);
        db.exec("COMMIT");
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
      sendJson(response, 200, { ok: true });
      return;
    }

    if (request.method === "PATCH" && route === "/api/student/profile") {
      requireRole(auth, "student");
      const input = await bodyJson(request);
      const name = typeof input.name === "string" ? input.name.trim() : "";
      if (!name || name.length > 80) throw fail("Name must be between 1 and 80 characters.");
      db.prepare("UPDATE students SET name = ? WHERE id = ?").run(name, auth.id);
      sendJson(response, 200, { user: { role: "student", id: auth.id, name } });
      return;
    }

    if (request.method === "GET" && route === "/api/records") {
      let studentId;
      if (auth.role === "student") {
        studentId = auth.id;
      } else {
        requireRole(auth, "teacher");
        studentId = Number(url.searchParams.get("studentId"));
        const student = db.prepare("SELECT id FROM students WHERE id = ? AND teacher_id = ?")
          .get(studentId, auth.id);
        if (!student) throw fail("Choose one of your student profiles first.");
      }
      const attempts = db.prepare(`
        SELECT id, grade, started_at AS startedAt, completed_at AS completedAt
        FROM attempts
        WHERE student_id = ? AND (
          completed_at IS NOT NULL OR EXISTS (
            SELECT 1 FROM attempt_items
            WHERE attempt_items.attempt_id = attempts.id AND attempt_items.marked_done = 1
          )
        )
        ORDER BY started_at DESC
      `).all(studentId);
      const itemsForAttempt = db.prepare(`
        SELECT attempt_items.question_index AS questionIndex,
               attempt_items.question_json AS questionJson,
               attempt_items.marked_done AS markedDone
        FROM attempt_items JOIN attempts ON attempts.id = attempt_items.attempt_id
        WHERE attempt_items.attempt_id = ?
          AND (attempt_items.marked_done = 1 OR attempts.completed_at IS NOT NULL)
        ORDER BY attempt_items.question_index
      `);
      sendJson(response, 200, {
        attempts: attempts.map((attempt) => ({
          ...attempt,
          items: itemsForAttempt.all(attempt.id).map((item) => ({
            questionIndex: item.questionIndex,
            markedDone: Boolean(item.markedDone),
            question: JSON.parse(item.questionJson)
          }))
        }))
      });
      return;
    }

    if (request.method === "POST" && route === "/api/attempts") {
      const input = await bodyJson(request);
      const grade = Number(input.grade);
      if (!GRADES.has(grade)) throw fail("Choose a supported grade.");
      let studentId;
      if (auth.role === "student") {
        studentId = auth.id;
      } else {
        requireRole(auth, "teacher");
        studentId = Number(input.studentId);
        const student = db.prepare("SELECT id FROM students WHERE id = ? AND teacher_id = ?")
          .get(studentId, auth.id);
        if (!student) throw fail("Choose one of your student profiles first.");
      }
      const attemptId = randomUUID();
      db.prepare("INSERT INTO attempts (id, student_id, grade) VALUES (?, ?, ?)")
        .run(attemptId, studentId, grade);
      sendJson(response, 201, { attemptId });
      return;
    }

    const itemRoute = route.match(/^\/api\/attempts\/([0-9a-f-]+)\/questions$/i);
    if (request.method === "PUT" && itemRoute) {
      const attempt = ownedAttempt(auth, itemRoute[1]);
      if (attempt.completed_at) throw fail("This exam session is already complete.", 409);
      const input = await bodyJson(request);
      const index = Number(input.questionIndex);
      if (!Number.isInteger(index) || index < 0 || index >= QUESTION_COUNTS[attempt.grade]
          || typeof input.markedDone !== "boolean") {
        throw fail("Question index or completion state is invalid.");
      }
      validateQuestion(input.question, attempt.grade, index);
      db.prepare(`
        INSERT INTO attempt_items (attempt_id, question_index, question_json, marked_done)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(attempt_id, question_index) DO UPDATE SET
          question_json = excluded.question_json, marked_done = excluded.marked_done
      `).run(attempt.id, index, JSON.stringify(input.question), Number(input.markedDone));
      sendJson(response, 200, { ok: true });
      return;
    }

    const finishRoute = route.match(/^\/api\/attempts\/([0-9a-f-]+)\/finish$/i);
    if (request.method === "POST" && finishRoute) {
      const attempt = ownedAttempt(auth, finishRoute[1]);
      if (attempt.completed_at) {
        sendJson(response, 200, { ok: true, alreadyCompleted: true });
        return;
      }
      const input = await bodyJson(request);
      if (!Array.isArray(input.questions) || input.questions.length !== QUESTION_COUNTS[attempt.grade]) {
        throw fail("A finished exam must include every question.");
      }
      const upsert = db.prepare(`
        INSERT INTO attempt_items (attempt_id, question_index, question_json, marked_done)
        VALUES (?, ?, ?, 0)
        ON CONFLICT(attempt_id, question_index) DO UPDATE SET
          marked_done = CASE
            WHEN attempt_items.question_json = excluded.question_json THEN attempt_items.marked_done
            ELSE 0
          END,
          question_json = excluded.question_json
      `);
      input.questions.forEach((question, index) => validateQuestion(question, attempt.grade, index));
      db.exec("BEGIN");
      try {
        input.questions.forEach((question, index) => upsert.run(attempt.id, index, JSON.stringify(question)));
        db.prepare("UPDATE attempts SET completed_at = datetime('now') WHERE id = ? AND completed_at IS NULL")
          .run(attempt.id);
        db.exec("COMMIT");
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
      sendJson(response, 200, { ok: true });
      return;
    }

    sendJson(response, 404, { error: "Not found." });
  }

  function serveStatic(request, response, url) {
    if (request.method !== "GET" && request.method !== "HEAD") {
      sendJson(response, 405, { error: "Method not allowed." });
      return;
    }
    const entry = STATIC_FILES[url.pathname];
    if (!entry) {
      sendJson(response, 404, { error: "Not found." });
      return;
    }
    const [file, contentType] = entry;
    response.writeHead(200, {
      "Content-Type": contentType,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": file === "index.html" ? "no-cache" : "public, max-age=300"
    });
    if (request.method === "HEAD") response.end();
    else createReadStream(path.join(ROOT, file)).pipe(response);
  }

  const server = createServer((request, response) => {
    try {
      const url = new URL(request.url, `http://${request.headers.host}`);
      if (url.pathname.startsWith("/api/")) {
        handleApi(request, response, url).catch((error) => {
          const status = Number.isInteger(error.status) ? error.status : 500;
          if (status >= 500) console.error(error);
          sendJson(response, status, {
            error: status >= 500 ? "An unexpected server error occurred." : error.message
          });
        });
      } else {
        serveStatic(request, response, url);
      }
    } catch (error) {
      console.error(error);
      sendJson(response, 500, { error: "An unexpected server error occurred." });
    }
  });
  server.database = db;
  return server;
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  const dbPath = process.env.DATABASE_PATH || path.join(ROOT, "data", "records.sqlite");
  const server = createApplicationServer({ dbPath });
  server.listen(port, () => console.log(`ABRSM Scale Exam Practice: http://localhost:${port}`));
}

module.exports = { createApplicationServer };
