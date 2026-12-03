const EXAMS = {
  3: [
    { section: "Scales (similar motion)", count: 1, keys: ["D", "A"], quality: "major", hands: ["both"] },
    { section: "Scales (similar motion)", count: 1, keys: ["E", "G"], quality: "minor", hands: ["both"] },
    { section: "Scales (similar motion)", count: 1, keys: ["Bb", "Eb"], quality: "major", hands: ["left", "right"] },
    { section: "Scales (similar motion)", count: 1, keys: ["B", "C"], quality: "minor", hands: ["left", "right"] },
    { section: "Contrary-motion scale", count: 0, keys: ["E"], quality: "major", hands: ["tonic"] },
    { section: "Chromatic contrary-motion scale", count: 0, keys: ["D"], hands: ["stated"], note: "Starting on D" },
    { section: "Arpeggios", count: 1, keys: ["D", "A"], quality: "major", hands: ["both"] },
    { section: "Arpeggios", count: 1, keys: ["E", "G"], quality: "minor", hands: ["both"] },
    { section: "Arpeggios", count: 1, keys: ["Bb", "Eb"], quality: "major", hands: ["left", "right"] },
    { section: "Arpeggios", count: 1, keys: ["B", "C"], quality: "minor", hands: ["left", "right"] }
  ],
  5: [
    { section: "Scales (similar motion)", count: 2, keys: ["A", "E", "B", "F#", "Db"], quality: "major", hands: ["both"], articulation: ["legato"] },
    { section: "Scales (similar motion)", count: 2, keys: ["F#", "C#", "G#", "Eb", "Bb"], quality: "minor", hands: ["both"], articulation: ["legato"] },
    { section: "Staccato scales", count: 0, variants: [{ key: "Ab", quality: "major" }, { key: "F", quality: "minor" }], hands: ["left", "right"], articulation: ["staccato"] },
    { section: "Contrary-motion scales", count: 0, variants: [{ key: "Db", quality: "major" }, { key: "C#", quality: "minor" }], hands: ["tonic"], articulation: ["legato"] },
    { section: "Chromatic contrary-motion scale", count: 0, keys: ["F#", "A#"], hands: ["third"], articulation: ["legato"] , note: "Starting on F# (left hand) and A# (right hand)" },
    { section: "Arpeggios", count: 2, keys: ["A", "E", "B", "F#", "Ab", "Db"], quality: "major", hands: ["both"], articulation: ["legato"] },
    { section: "Arpeggios", count: 2, keys: ["F#", "C#", "G#", "Eb", "F", "Bb"], quality: "minor", hands: ["both"], articulation: ["legato"] },
    { section: "Diminished seventh", count: 0, keys: ["B"], hands: ["left", "right"], articulation: ["legato"] , note: "Starting on B" }
  ],
  6: [
    { section: "Scales (similar motion)", count: 2, keys: ["D", "F", "Ab", "B"], quality: "major", hands: ["both"], articulation: ["legato", "staccato"], minorType: "na" },
    { section: "Scales (similar motion)", count: 2, keys: ["D", "F", "G#", "B"], quality: "minor", hands: ["both"], articulation: ["legato", "staccato"], minorType: ["harmonic", "melodic"] },
    { section: "Contrary-motion scales", count: 2, keys: ["D", "F", "Ab", "B"], quality: "major", hands: ["tonic"], articulation: ["legato"], minorType: "na" },
    { section: "Contrary-motion scales", count: 2, keys: ["D", "F", "G#", "B"], quality: "minor", hands: ["tonic"], articulation: ["legato"], minorType: "na" },
    { section: "Chromatic scales (similar motion)", count: 0, keys: ["G#"], hands: ["both"], articulation: ["legato", "staccato"], note: "Starting on G#", minorType: "na" },
    { section: "Chromatic scales (similar motion)", count: 0, keys: ["B"], hands: ["both"], articulation: ["legato", "staccato"], note: "Starting on B", minorType: "na" },
    { section: "Arpeggios", count: 2, keys: ["D", "F", "Ab", "B"], quality: "major", hands: ["both"], articulation: ["legato"], minorType: "na" },
    { section: "Arpeggios", count: 2, keys: ["D", "F", "G#", "B"], quality: "minor", hands: ["both"], articulation: ["legato"], minorType: "na" },
    { section: "Dominant seventh", count: 2, keys: ["D", "F", "Ab", "B"], hands: ["both"], articulation: ["legato"], note: "In the keys of D, F, Ab and B", minorType: "na" },
    { section: "Diminished seventh", count: 0, variants: [{ key: "G#" }, { key: "B" }], hands: ["both"], articulation: ["legato"], minorType: "na" }
  ]
};

const GRADE_COUNT = 8;

const HAND_LABELS = {
  both: "Hands together",
  tonic: "Hands starting on the tonic (unison)",
  stated: "Hands starting on the stated note (unison)",
  third: "Hands starting a major third apart",
  left: "Left hand",
  right: "Right hand"
};

const app = document.querySelector("#app");
const state = {
  page: "home",
  staticMode: false,
  grade: null,
  picks: [],
  index: 0,
  user: null,
  students: [],
  studentId: null,
  records: [],
  attemptId: null,
  attemptGrade: null,
  reviewOnly: false,
  busy: false,
  recordSort: "date",
  notice: "",
  progressWarning: "",
  animationTimer: null,
  animationTimeout: null
};

function validateExamData() {
  for (const [grade, questions] of Object.entries(EXAMS)) {
    if (!Array.isArray(questions) || questions.length === 0) {
      throw new Error(`Grade ${grade} has no questions.`);
    }

    questions.forEach((question, index) => {
      const label = `Grade ${grade}, question ${index + 1}`;
      if (!question.section) throw new Error(`${label} is missing a section.`);
      if (!Array.isArray(question.keys) && !Array.isArray(question.variants)) {
        throw new Error(`${label} must provide keys or variants.`);
      }
      if (!Array.isArray(question.hands) || question.hands.length === 0) {
        throw new Error(`${label} is missing hands.`);
      }
      if (Array.isArray(question.keys) && question.count > question.keys.length) {
        throw new Error(`${label} selects ${question.count} keys from only ${question.keys.length}.`);
      }
      if (Array.isArray(question.variants) && question.variants.length === 0) {
        throw new Error(`${label} has an empty variants list.`);
      }
    });
  }
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers
    },
    body: options.body ? JSON.stringify(options.body) : undefined
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "The request could not be completed.");
  return result;
}

function showNotice(message) {
  state.notice = message;
  render();
}

function scenarioId(question, pick) {
  return JSON.stringify({
    section: question.section,
    displayedKey: displayedKeys(question, pick),
    hands: pick.hands,
    subQuestions: subQuestionsFor(question, pick)
  });
}

function isScenarioDone(question, pick, grade = state.grade) {
  const id = scenarioId(question, pick);
  return state.records.some((attempt) => attempt.grade === grade && attempt.items.some((item) =>
    (item.markedDone || attempt.completedAt) && scenarioIdFromSnapshot(item.question) === id
  ));
}

function scenarioIdFromSnapshot(question) {
  return JSON.stringify({
    section: question.section,
    displayedKey: question.displayedKey,
    hands: question.hands,
    subQuestions: question.subQuestions || (question.keys || []).map((key) => ({
      key,
      quality: question.quality || "",
      articulation: question.articulation || "",
      minorType: question.minorType || ""
    }))
  });
}

function gradeProgress(grade) {
  const completed = new Set();
  const questions = EXAMS[grade] || [];
  state.records.filter((attempt) => attempt.grade === grade).forEach((attempt) => {
    attempt.items.forEach((item) => {
      if (!item.markedDone && !attempt.completedAt) return;
      const index = item.questionIndex;
      const pick = state.grade === grade ? state.picks[index] : null;
      if (!pick || isScenarioDone(questions[index], pick, grade)) completed.add(index);
    });
  });
  return completed;
}

function snapshotQuestion(index) {
  const question = EXAMS[state.grade][index];
  const pick = state.picks[index];
  const variant = pick.variantIndex >= 0 ? question.variants[pick.variantIndex] : null;
  const subQuestions = subQuestionsFor(question, pick);
  const articulations = [...new Set(subQuestions.map((subQuestion) => subQuestion.articulation).filter(Boolean))];
  const minorTypes = [...new Set(subQuestions.map((subQuestion) => subQuestion.minorType).filter(Boolean))];
  return {
    grade: state.grade,
    questionIndex: index,
    section: question.section,
    keys: variant ? [variant.key] : [...pick.keys],
    quality: variant?.quality || question.quality || "",
    subQuestions,
    hands: pick.hands,
    handsLabel: handLabel(pick.hands),
    articulation: articulations.length === 1 ? articulations[0] : "",
    articulationLabel: articulations.length === 1 ? titleCase(articulations[0]) : "",
    minorType: minorTypes.length === 1 ? minorTypes[0] : "",
    minorTypeLabel: minorTypes.length === 1 ? minorLabel(minorTypes[0]) : "",
    notes: question.note || "",
    displayedKey: displayedKeys(question, pick),
    variantIndex: pick.variantIndex
  };
}

function pickFromSnapshot(question, saved) {
  const choices = choicesFor(question);
  const savedKeys = saved.variantIndex >= 0
    ? [choices.variants[saved.variantIndex]?.key].filter(Boolean)
    : saved.keys;
  const candidate = {
    keys: saved.variantIndex < 0 ? saved.keys : [],
    variantIndex: saved.variantIndex,
    hands: saved.hands,
    subQuestions: Array.isArray(saved.subQuestions)
      ? saved.subQuestions.map(({ key, articulation = "", minorType = "" }) => ({ key, articulation, minorType }))
      : savedKeys.map((key) => ({
        key,
        articulation: saved.articulation || "",
        minorType: saved.minorType || ""
      }))
  };
  const keysValid = candidate.variantIndex >= 0
    ? Boolean(choices.variants[candidate.variantIndex])
    : choices.keys.length === 0
      ? candidate.keys.length === 0
      : choices.keys.some((keys) => JSON.stringify(keys) === JSON.stringify(candidate.keys));
  const expectedKeys = candidate.variantIndex >= 0
    ? [choices.variants[candidate.variantIndex]?.key].filter(Boolean)
    : candidate.keys;
  const subQuestionsValid = JSON.stringify(candidate.subQuestions.map(({ key }) => key)) === JSON.stringify(expectedKeys)
    && candidate.subQuestions.every((subQuestion) =>
      (!question.articulation?.length || question.articulation.includes(subQuestion.articulation))
      && (!choices.minorTypes.length || choices.minorTypes.includes(subQuestion.minorType)));
  if (!keysValid || !subQuestionsValid || !question.hands.includes(candidate.hands)) {
    return randomPick(question);
  }
  return candidate;
}

function randomItem(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function combinations(items, count) {
  if (count === 0) return [];
  const result = [];
  function collect(start, selected) {
    if (selected.length === count) {
      result.push(selected);
      return;
    }
    for (let i = start; i <= items.length - (count - selected.length); i += 1) {
      collect(i + 1, [...selected, items[i]]);
    }
  }
  collect(0, []);
  return result;
}

function choicesFor(question) {
  const articulations = question.articulation || [];
  const minorTypes = Array.isArray(question.minorType) ? question.minorType : [];
  return {
    keys: combinations(question.keys || [], question.count || 0),
    variants: question.variants || [],
    hands: (question.hands || []).filter((hand) => hand === "left" || hand === "right"),
    articulation: articulations.length > 1 ? articulations : [],
    minorTypes
  };
}

function selectedKeysFor(question, pick) {
  if (pick.variantIndex >= 0) {
    const variant = question.variants[pick.variantIndex];
    return variant ? [variant.key] : [];
  }
  return pick.keys;
}

function randomKeySettings(question, keys) {
  const choices = choicesFor(question);
  return keys.map((key) => ({
    key,
    articulation: choices.articulation.length
      ? randomItem(choices.articulation)
      : (question.articulation?.[0] || ""),
    minorType: choices.minorTypes.length
      ? randomItem(choices.minorTypes)
      : ""
  }));
}

function subQuestionsFor(question, pick) {
  const settings = new Map((pick.subQuestions || []).map((item) => [item.key, item]));
  return selectedKeysFor(question, pick).map((key) => {
    const setting = settings.get(key) || {};
    return {
      key,
      quality: pick.variantIndex >= 0
        ? (question.variants[pick.variantIndex]?.quality || "")
        : (question.quality || ""),
      articulation: setting.articulation || "",
      minorType: setting.minorType || ""
    };
  });
}

function synchronizeSubQuestions(question, pick) {
  const previous = new Map((pick.subQuestions || []).map((item) => [item.key, item]));
  const keys = selectedKeysFor(question, pick);
  const defaults = randomKeySettings(question, keys);
  pick.subQuestions = defaults.map((setting) => previous.get(setting.key) || setting);
}

function hasShuffleOptions(question) {
  const choices = choicesFor(question);
  return choices.keys.length > 1 || choices.variants.length > 1 || choices.hands.length > 1 || choices.articulation.length > 1 || choices.minorTypes.length > 1;
}

function randomPick(question) {
  const choices = choicesFor(question);
  const variantIndex = choices.variants.length ? Math.floor(Math.random() * choices.variants.length) : -1;
  const pick = {
    keys: choices.keys.length ? randomItem(choices.keys) : [],
    variantIndex,
    hands: choices.hands.length ? randomItem(choices.hands) : (question.hands?.[0] || ""),
    subQuestions: []
  };
  pick.subQuestions = randomKeySettings(question, selectedKeysFor(question, pick));
  return pick;
}

function makeInitialPicks(grade) {
  return EXAMS[grade].map((question) => randomPick(question));
}

function displayedKeys(question, pick) {
  if (pick.variantIndex >= 0) {
    const variant = question.variants[pick.variantIndex];
    if (!variant) return "No key selection";
    return formatMusicText(`${variant.key}${variant.quality ? ` ${variant.quality}` : ""}`.trim());
  }
  if (pick.keys.length) {
    return formatMusicText(`${pick.keys.join(", ")} ${question.quality || ""}`.trim());
  }
  if (question.note) return formatMusicText(question.note);
  return formatMusicText(`${question.keys.join(", ")} ${question.quality || ""}`.trim()) || "No key selection";
}

function handLabel(hand) {
  return HAND_LABELS[hand] || "";
}

function titleCase(value) {
  return value ? `${value.charAt(0).toUpperCase()}${value.slice(1)}` : "";
}

function minorLabel(minorType) {
  return minorType ? `${titleCase(minorType)} minor` : "";
}

function subQuestionLabel(subQuestion, pick) {
  const keyText = formatMusicText(`${subQuestion.key}${subQuestion.quality ? ` ${subQuestion.quality}` : ""}`);
  const tags = [titleCase(subQuestion.articulation), handLabel(pick.hands), minorLabel(subQuestion.minorType)].filter(Boolean);
  return `${keyText}${tags.length ? ` · ${tags.join(" · ")}` : ""}`;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function formatMusicText(value) {
  return String(value)
    .replace(/([A-G])#/g, "$1♯")
    .replace(/([A-G])b/g, "$1♭");
}

function selected(value, current) {
  return value === current ? " selected" : "";
}

function selectField({
  index, field, label, options, value, placeholder, disabled = false,
  subQuestionKey, format = (item) => item
}) {
  if (!options.length) return "";
  const hasValue = Array.isArray(value) ? value.length > 0 : Boolean(value);
  const optionMarkup = options.map((option) => {
    const optionValue = Array.isArray(option) ? option.join("|") : option;
    const currentValue = Array.isArray(value) ? value.join("|") : value;
    return `<option value="${escapeHtml(optionValue)}"${selected(optionValue, currentValue)}>${escapeHtml(format(option))}</option>`;
  }).join("");
  const placeholderMarkup = hasValue ? "" : `<option value="" selected disabled>${escapeHtml(placeholder)}</option>`;
  const keyAttribute = subQuestionKey === undefined ? "" : ` data-subquestion-key="${escapeHtml(subQuestionKey)}"`;
  return `<label class="field-label">${escapeHtml(label)}
    <select data-index="${index}" data-field="${field}"${keyAttribute}${disabled || (options.length === 1 && hasValue) ? " disabled" : ""}>${placeholderMarkup}${optionMarkup}</select>
  </label>`;
}

function fieldsMarkup(index, question, pick) {
  const choices = choicesFor(question);
  const fields = [
    selectField({
      index,
      field: "variantIndex",
      label: "Question",
      options: choices.variants.map((variant, variantIndex) => variantIndex),
      value: pick.variantIndex,
      placeholder: "Choose a question",
      format: (variantIndex) => {
        const variant = choices.variants[variantIndex];
        return formatMusicText(`${variant.key}${variant.quality ? ` ${variant.quality}` : ""}`.trim());
      }
    }),
    selectField({
      index,
      field: "keys",
      label: question.count > 1 ? "Choose keys" : "Choose key",
      options: choices.keys,
      value: pick.keys,
      placeholder: "Choose from available keys",
      format: (keys) => formatMusicText(`${keys.join(", ")} ${question.quality || ""}`.trim())
    }),
    selectField({
      index,
      field: "hands",
      label: "Hand",
      options: choices.hands,
      value: pick.hands,
      placeholder: "Choose a hand",
      format: (hand) => handLabel(hand)
    })
  ];
  const perKeyFields = subQuestionsFor(question, pick).map((subQuestion) => {
    const keyLabel = formatMusicText(`${subQuestion.key}${subQuestion.quality ? ` ${subQuestion.quality}` : ""}`);
    const settings = [
      selectField({
        index,
        field: "articulation",
        subQuestionKey: subQuestion.key,
        label: "Articulation",
        options: choices.articulation,
        value: subQuestion.articulation,
        placeholder: "Choose articulation",
        format: titleCase
      }),
      selectField({
        index,
        field: "minorType",
        subQuestionKey: subQuestion.key,
        label: "Minor form",
        options: choices.minorTypes.length > 1 ? choices.minorTypes : [],
        value: subQuestion.minorType,
        placeholder: "Choose minor form",
        format: titleCase
      })
    ].filter(Boolean).join("");
    if (!settings) return "";
    return `<div class="subquestion-fields" data-subquestion-key="${escapeHtml(subQuestion.key)}"><strong>${escapeHtml(keyLabel)}</strong>${settings}</div>`;
  }).join("");
  return `${fields.filter(Boolean).join("")}${perKeyFields}`;
}

function questionSummary(question, pick, includeSection = true) {
  const sectionText = includeSection ? `${question.section} · ` : "";
  const summaries = subQuestionsFor(question, pick).map((subQuestion) => subQuestionLabel(subQuestion, pick));
  if (!summaries.length) return `${sectionText}${displayedKeys(question, pick)}`;
  return `${sectionText}${summaries.join("; ")}`;
}

function renderNotice() {
  const message = state.notice || state.progressWarning;
  return message ? `<p class="notice" role="status">${escapeHtml(message)}</p>` : "";
}

async function loadRecords() {
  if (!state.user) {
    state.records = [];
    return;
  }
  const query = state.user.role === "teacher" ? `?studentId=${state.studentId || ""}` : "";
  if (state.user.role === "teacher" && !state.studentId) {
    state.records = [];
    return;
  }
  const { attempts } = await api(`/api/records${query}`);
  state.records = attempts;
}

async function loadAccount() {
  const { user } = await api("/api/me");
  state.user = user;
  if (user?.role === "teacher") {
    const { students } = await api("/api/students");
    state.students = students;
  }
  if (user?.role === "student") await loadRecords();
}

async function beginAttempt() {
  if (!state.user) return;
  if (state.attemptId && state.attemptGrade === state.grade) return;
  const body = { grade: state.grade };
  if (state.user.role === "teacher") {
    if (!state.studentId) throw new Error("Select a student before starting an exam.");
    body.studentId = state.studentId;
  }
  const result = await api("/api/attempts", { method: "POST", body });
  state.attemptId = result.attemptId;
  state.attemptGrade = state.grade;
}

async function handleSubmit(event) {
  const form = event.target.closest("form[data-form]");
  if (!form || state.busy) return;
  event.preventDefault();
  state.busy = true;
  const values = Object.fromEntries(new FormData(form));
  try {
    if (form.dataset.form === "teacher-login") {
      const registering = Boolean(state.registering);
      const { user } = await api(registering ? "/api/auth/register" : "/api/auth/login-teacher", {
        method: "POST",
        body: { username: values.username, password: values.password }
      });
      state.user = user;
      state.registering = false;
      state.students = [];
      state.page = "home";
      await loadAccount();
    } else if (form.dataset.form === "student-login") {
      const { user } = await api("/api/auth/login-student", {
        method: "POST",
        body: { accessCode: values.accessCode }
      });
      state.user = user;
      state.page = "home";
      await loadAccount();
    } else if (form.dataset.form === "create-student") {
      const { student, accessCode } = await api("/api/students", {
        method: "POST",
        body: { name: values.name }
      });
      state.students.push({ ...student, accessCode });
      state.studentId = student.id;
      state.lastAccessCode = accessCode;
    } else if (form.dataset.form === "edit-profile") {
      const { user } = await api("/api/student/profile", {
        method: "PATCH",
        body: { name: values.name }
      });
      state.user = user;
    }
    state.notice = "";
    render();
  } catch (error) {
    showNotice(error.message);
  } finally {
    state.busy = false;
  }
}

function renderLogin() {
  const teacher = state.loginMode !== "student";
  app.innerHTML = `${renderNotice()}
    <div class="page-top"><button class="text-button" data-action="home">← Home</button></div>
    <section class="intro"><p class="eyebrow">Account access</p><h1>Sign in</h1>
      <p>Teachers manage student profiles. Students sign in with a code from their teacher.</p>
    </section>
    <div class="auth-tabs" role="group" aria-label="Choose account type">
      <button class="button ${teacher ? "button-primary" : "button-secondary"}" data-action="login-teacher">Teacher</button>
      <button class="button ${teacher ? "button-secondary" : "button-primary"}" data-action="login-student">Student</button>
    </div>
    ${teacher ? `<form class="auth-form" data-form="teacher-login">
      <h2>Teacher account</h2>
      <label class="form-label">Username<input name="username" autocomplete="username" required minlength="3" maxlength="32"></label>
      <label class="form-label">Password<input name="password" type="password" autocomplete="${state.registering ? "new-password" : "current-password"}" required minlength="4" maxlength="128"></label>
      <button class="button button-primary" type="submit">${state.registering ? "Create teacher account" : "Sign in"}</button>
      <button class="text-button" type="button" data-action="toggle-register">${state.registering ? "Already registered? Sign in" : "Register as a teacher"}</button>
    </form>` : `<form class="auth-form" data-form="student-login">
      <h2>Student access</h2>
      <p>Ask your teacher for your personal access code.</p>
      <label class="form-label">Access code<input name="accessCode" autocomplete="one-time-code" required></label>
      <button class="button button-primary" type="submit">Open my profile</button>
    </form>`}`;
}

function renderTeacherHome() {
  const selectedStudent = state.students.find((student) => student.id === state.studentId);
  app.innerHTML = `${renderNotice()}
    <section class="intro"><p class="eyebrow">Teacher dashboard</p><h1>Welcome, ${escapeHtml(state.user.username)}</h1>
      <p>Create student profiles and select who is practicing. Their progress is saved to your account.</p>
    </section>
    <div class="dashboard-actions">
      <button class="button button-secondary" data-action="login">Sign in as another user</button>
      <button class="button button-secondary" data-action="logout">Sign out</button>
    </div>
    <form class="inline-form" data-form="create-student">
      <h2>Add a student</h2>
      <label class="form-label">Student name<input name="name" required maxlength="80"></label>
      <button class="button button-primary" type="submit">Create profile</button>
    </form>
    ${state.lastAccessCode ? `<p class="access-code-notice"><strong>New student access code: </strong><code>${escapeHtml(state.lastAccessCode)}</code></p>` : ""}
    <section class="dashboard-panel">
      <h2>Your students</h2>
      ${state.students.length ? `<div class="student-grid">${state.students.map((student) => `
        <article class="student-card">
          <h3>${escapeHtml(student.name)}</h3>
          <p class="student-access-code"><span>Access code</span><code>${escapeHtml(student.accessCode || "")}</code></p>
          <div class="student-actions">
            <button class="button button-primary" data-action="select-student" data-student-id="${student.id}">View / practice</button>
            <button class="text-button danger-button" data-action="delete-student" data-student-id="${student.id}">Delete</button>
          </div>
        </article>`).join("")}</div>` : `<p>No student profiles yet.</p>`}
    </section>
    ${selectedStudent ? `<section class="dashboard-panel">
      <div class="section-heading"><h2>${escapeHtml(selectedStudent.name)}’s practice</h2>
        <button class="button button-secondary" data-action="records">Exam records</button></div>
      <div class="grade-grid">${authenticatedGradeCards()}</div>
    </section>` : ""}
    <p class="privacy-note">Teacher access only shows students created under this account.</p>`;
}

function renderStudentHome() {
  app.innerHTML = `${renderNotice()}
    <section class="intro"><p class="eyebrow">Student profile</p><h1>Hello, ${escapeHtml(state.user.name)}</h1>
      <p>Your teacher can see your saved practice progress.</p></section>
    <div class="dashboard-actions">
      <form class="inline-form compact-form" data-form="edit-profile">
        <label class="form-label">Your name<input name="name" value="${escapeHtml(state.user.name)}" required maxlength="80"></label>
        <button class="button button-secondary" type="submit">Update name</button>
      </form>
      <button class="button button-secondary" data-action="records">My exam records</button>
      <button class="button button-secondary" data-action="logout">Sign out</button>
    </div>
    <section aria-labelledby="grade-heading"><h2 id="grade-heading">Choose a grade to practice</h2>
      <div class="grade-grid">${authenticatedGradeCards()}</div>
    </section>`;
}

function authenticatedGradeCards() {
  return Array.from({ length: GRADE_COUNT }, (_, index) => index + 1).map((grade) => {
    const enabled = Boolean(EXAMS[grade]);
    return `<button class="grade-card${enabled ? "" : " grade-card-disabled"}" data-action="grade" data-grade="${grade}"${enabled ? "" : " disabled"}>
      <span class="grade-label">Grade</span><span class="grade-number">${grade}</span>
      <span class="grade-progress">${enabled ? `${gradeProgress(grade).size} previously completed` : "Coming later"}</span>
    </button>`;
  }).join("");
}

function renderRecords() {
  const records = [...state.records];
  if (state.recordSort === "grade") records.sort((a, b) => a.grade - b.grade);
  if (state.recordSort === "section") records.sort((a, b) =>
    a.items.map((item) => item.question.section).join(", ")
      .localeCompare(b.items.map((item) => item.question.section).join(", ")));
  app.innerHTML = `${renderNotice()}
    <div class="page-top"><button class="text-button" data-action="home">← Dashboard</button></div>
    <section class="intro"><p class="eyebrow">Practice history</p><h1>${state.user.role === "student" ? "My exam records" : "Student exam records"}</h1>
      <p>Select a session to load its saved settings. Missing questions will be randomized and can be changed before practice.</p>
    </section>
    <label class="sort-control">Sort records
      <select data-record-sort>
        <option value="date"${selected("date", state.recordSort)}>Most recent</option>
        <option value="grade"${selected("grade", state.recordSort)}>Grade</option>
        <option value="section"${selected("section", state.recordSort)}>Section</option>
      </select>
    </label>
    <section class="record-list">${records.length ? records.map((attempt) => `
      <article class="record-card">
        <button class="record-open" data-action="resume-record" data-attempt-id="${escapeHtml(attempt.id)}">
          <span><strong>Grade ${attempt.grade}</strong><small>${escapeHtml(new Date(`${attempt.startedAt.replace(" ", "T")}Z`).toLocaleString())}</small></span>
          <span>${attempt.completedAt ? "Exam finished" : "Partial practice"} · ${attempt.items.length} saved question${attempt.items.length === 1 ? "" : "s"}</span>
          <span class="record-link">Practice these settings →</span>
        </button>
        <details><summary>View saved questions</summary>
          <ol>${attempt.items.map((item) => `<li>${escapeHtml(item.question.section)} — ${savedQuestionSummary(item.question)}</li>`).join("")}</ol>
        </details>
      </article>`).join("") : `<p>No saved exam records yet.</p>`}</section>`;
}

function renderHome() {
  if (state.user?.role === "teacher") return renderTeacherHome();
  if (state.user?.role === "student") return renderStudentHome();
  const grades = Array.from({ length: GRADE_COUNT }, (_, i) => i + 1);
  app.innerHTML = `${renderNotice()}
    <section class="intro">
      <p class="eyebrow">ABRSM piano</p>
      <h1>Scale exam practice</h1>
      <p>${state.staticMode
        ? "Choose a grade to practice exam questions. This GitHub Pages version runs in visitor mode and does not save progress."
        : "Choose a grade to practice exam questions as a visitor, or sign in to save student progress."}</p>
      ${state.staticMode ? "" : '<button class="button button-primary" data-action="login">Teacher / student sign in</button>'}
    </section>
    <section aria-labelledby="grade-heading">
      <h2 id="grade-heading">Select exam grade</h2>
      <div class="grade-grid">
        ${grades.map((grade) => {
          const enabled = Boolean(EXAMS[grade]);
          return `<button class="grade-card${enabled ? "" : " grade-card-disabled"}" data-action="grade" data-grade="${grade}"${enabled ? "" : " disabled"}>
            <span class="grade-label">Grade</span>
            <span class="grade-number">${grade}</span>
            <span class="grade-progress">${enabled ? "Practice as visitor · progress not saved" : "Coming later"}</span>
          </button>`;
        }).join("")}
      </div>
    </section>
    <p class="privacy-note">${state.staticMode
      ? "Student accounts and saved records are available when the app is run with its Node.js server."
      : "Visitor practice is not saved. Sign in with an account to save student progress."}</p>`;
}

function renderQuestionFields(index, question, pick) {
  return `<div class="question-fields">${fieldsMarkup(index, question, pick)}</div>`;
}

function savedQuestionSummary(question) {
  if (Array.isArray(question.subQuestions) && question.subQuestions.length) {
    return question.subQuestions.map((subQuestion) => {
      const keyText = formatMusicText(`${subQuestion.key}${subQuestion.quality ? ` ${subQuestion.quality}` : ""}`);
      const tags = [
        titleCase(subQuestion.articulation),
        question.handsLabel,
        minorLabel(subQuestion.minorType)
      ].filter(Boolean);
      return `${keyText}${tags.length ? ` · ${tags.join(" · ")}` : ""}`;
    }).map(escapeHtml).join("; ");
  }
  return `${escapeHtml(question.displayedKey)}${question.articulationLabel ? ` · ${escapeHtml(question.articulationLabel)}` : ""}${question.handsLabel ? ` · ${escapeHtml(question.handsLabel)}` : ""}${question.minorTypeLabel ? ` · ${escapeHtml(question.minorTypeLabel)}` : ""}`;
}

function renderSetup() {
  const questions = EXAMS[state.grade];
  const done = gradeProgress(state.grade);
  app.innerHTML = `${renderNotice()}
    <div class="page-top">
      <button class="text-button" data-action="home">← Grades</button>
      <span class="grade-pill">Grade ${state.grade}</span>
    </div>
    <section class="intro setup-intro">
      <h1>Build your exam</h1>
    </section>
    <div class="setup-toolbar">
      <div class="setup-actions">
        <button class="button button-secondary" data-action="random-all">Random all</button>
        <button class="button button-primary" data-action="start-exam">Start exam</button>
      </div>
    </div>
    <section class="question-list" aria-label="Exam questions">
      ${questions.map((question, index) => `<article class="row-card">
        <div class="row-heading">
          <span class="row-number">${String(index + 1).padStart(2, "0")}</span>
          <div>
            <h2>${escapeHtml(question.section)}</h2>
            <p class="row-result">${escapeHtml(questionSummary(question, state.picks[index], false))}</p>
          </div>
          ${done.has(index) ? '<span class="done-label">Done</span>' : ""}
        </div>
        ${renderQuestionFields(index, question, state.picks[index])}
        <button class="text-button row-random" data-action="random-row" data-index="${index}">Random this row</button>
      </article>`).join("")}
    </section>
    `;
}

function questionDisplay(question, pick, index, done) {
  const subQuestions = subQuestionsFor(question, pick);
  return `<section id="exam-current" class="exam-question">
    <div class="exam-question-top">
      <span class="question-counter">Question ${index + 1} of ${EXAMS[state.grade].length}</span>
      <button class="button button-secondary" data-action="random-current" data-index="${index}"${hasShuffleOptions(question) ? "" : " disabled"}>Random this question</button>
    </div>
    <p class="current-animation-status" role="status" aria-live="polite"></p>
    <h1 class="result-title">${escapeHtml(displayedKeys(question, pick))}</h1>
    <p class="section-subtitle">${escapeHtml(question.section)}</p>
    <div class="result-tags">
      ${subQuestions.map((subQuestion) => `<span class="result-tag">${escapeHtml(subQuestionLabel(subQuestion, pick))}</span>`).join("")}
    </div>
    <div class="exam-fields">${fieldsMarkup(index, question, pick)}</div>
    ${state.user && !state.reviewOnly ? `<button class="completion-toggle${done ? " is-done" : ""}" data-action="toggle-done" data-index="${index}" aria-pressed="${done}"${done ? " disabled" : ""}>
      ${done ? "✓ Completed" : "Mark question as done"}
    </button>` : `<p class="visitor-note">Sign in to save completed questions.</p>`}
  </section>`;
}

function sidebar() {
  const questions = EXAMS[state.grade];
  const done = gradeProgress(state.grade);
  return `<aside class="exam-sidebar" aria-label="Exam questions">
    <h2>Questions</h2>
    <ol>
      ${questions.map((question, index) => {
        const active = index === state.index;
        const summary = questionSummary(question, state.picks[index], false);
        const label = `${question.section}: ${summary}${done.has(index) ? ", completed" : ""}`;
        return `<li>
          <button class="sidebar-question${active ? " is-current" : ""}${done.has(index) ? " is-done" : ""}" data-action="jump" data-index="${index}" aria-current="${active ? "step" : "false"}">
            <span class="sidebar-number">${index + 1}</span>
            <span class="sidebar-text">${escapeHtml(label)}</span>
          </button>
        </li>`;
      }).join("")}
    </ol>
  </aside>`;
}

function renderExam() {
  const questions = EXAMS[state.grade];
  const done = gradeProgress(state.grade);
  const question = questions[state.index];
  const nextButton = state.index < questions.length - 1 ? "Next scale" : "Finish exam";
  app.innerHTML = `${renderNotice()}
    <div class="page-top">
      <button class="text-button" data-action="setup">← Question setup</button>
      <span class="grade-pill">Grade ${state.grade}</span>
    </div>
    <div class="exam-layout">
      <div class="exam-main">
        ${questionDisplay(question, state.picks[state.index], state.index, done.has(state.index))}
        <nav class="exam-navigation" aria-label="Question navigation">
          <button class="button button-secondary" data-action="previous"${state.index === 0 ? " disabled" : ""}>Previous scale</button>
          <button class="button button-primary" data-action="next">${nextButton}</button>
        </nav>
      </div>
      ${sidebar()}
    </div>`;
}

function renderFinished() {
  const doneCount = gradeProgress(state.grade).size;
  app.innerHTML = `${renderNotice()}
    <section class="finished-card">
      <p class="eyebrow">Practice complete</p>
      <h1>That’s the end of this question list.</h1>
      <p>${state.user
        ? `This exam session saved all ${EXAMS[state.grade].length} questions for Grade ${state.grade}; ${doneCount} have been marked done.`
        : "You finished the question list. Visitor progress was not saved."}</p>
      <div class="finished-actions">
        <button class="button button-primary" data-action="review-exam">Review questions</button>
        <button class="button button-secondary" data-action="setup">Back to question setup</button>
      </div>
    </section>`;
}

function render() {
  if (state.page === "home") renderHome();
  if (state.page === "login") renderLogin();
  if (state.page === "records") renderRecords();
  if (state.page === "setup") renderSetup();
  if (state.page === "exam") renderExam();
  if (state.page === "finished") renderFinished();
  app.focus({ preventScroll: true });
  state.notice = "";
}

function updateQuestionSummary(index, container) {
  const question = EXAMS[state.grade][index];
  const pick = state.picks[index];
  const target = container.querySelector(".row-result");
  if (target) target.textContent = questionSummary(question, pick, false);
  updateFields(index, container, question);
  const title = container.querySelector(".result-title");
  if (title) title.textContent = displayedKeys(question, pick);
  const tags = container.querySelector(".result-tags");
  if (tags) tags.innerHTML = subQuestionsFor(question, pick)
    .map((subQuestion) => `<span class="result-tag">${escapeHtml(subQuestionLabel(subQuestion, pick))}</span>`).join("");
  updateDoneHighlights(index);
}

function updateFields(index, container, question) {
  const fields = container.querySelector(".question-fields, .exam-fields");
  const existingKeys = [...container.querySelectorAll(".subquestion-fields")].map((group) => group.dataset.subquestionKey);
  const selectedKeys = selectedKeysFor(question, state.picks[index]);
  if (JSON.stringify(existingKeys) !== JSON.stringify(selectedKeys)) {
    if (fields) fields.innerHTML = fieldsMarkup(index, question, state.picks[index]);
    return;
  }
  for (const select of container.querySelectorAll("select[data-field]")) {
    if (Number(select.dataset.index) !== index) continue;
    const setting = select.dataset.subquestionKey
      ? state.picks[index].subQuestions.find((item) => item.key === select.dataset.subquestionKey)
      : state.picks[index];
    const value = setting[select.dataset.field];
    select.value = Array.isArray(value) ? value.join("|") : value;
  }
}

function updateSetupRow(index) {
  const row = app.querySelector(`.row-card select[data-index="${index}"]`)?.closest(".row-card");
  if (row) updateQuestionSummary(index, row);
}

function updateDoneHighlights(index) {
  const question = EXAMS[state.grade]?.[index];
  if (!question) return;
  const isDone = isScenarioDone(question, state.picks[index]);

  const row = app.querySelector(`.row-card select[data-index="${index}"]`)?.closest(".row-card");
  if (row) {
    const heading = row.querySelector(".row-heading");
    heading?.querySelector(".done-label")?.remove();
    if (isDone) {
      const label = document.createElement("span");
      label.className = "done-label";
      label.textContent = "Done";
      heading?.append(label);
    }
  }

  if (index === state.index) {
    const toggle = app.querySelector(".completion-toggle");
    if (toggle) {
      toggle.classList.toggle("is-done", isDone);
      toggle.setAttribute("aria-pressed", String(isDone));
      toggle.disabled = isDone;
      toggle.textContent = isDone ? "✓ Completed" : "Mark question as done";
    }

    const sidebarQuestion = app.querySelector(`.sidebar-question[data-index="${index}"]`);
    if (sidebarQuestion) {
      sidebarQuestion.classList.toggle("is-done", isDone);
      const sidebarText = sidebarQuestion.querySelector(".sidebar-text");
      if (sidebarText) {
        const summary = questionSummary(question, state.picks[index], false);
        sidebarText.textContent = `${question.section}: ${summary}${isDone ? ", completed" : ""}`;
      }
    }
  }
}

function updateExamRow(index) {
  if (index === state.index) {
    const current = app.querySelector("#exam-current");
    if (current) updateQuestionSummary(index, current);
  }
}

function updatePickFromSelect(select) {
  const index = Number(select.dataset.index);
  const field = select.dataset.field;
  const raw = select.value;
  if (field === "keys") state.picks[index][field] = raw ? raw.split("|") : [];
  else if (field === "variantIndex") state.picks[index][field] = raw === "" ? -1 : Number(raw);
  else if (select.dataset.subquestionKey) {
    const setting = state.picks[index].subQuestions.find((item) => item.key === select.dataset.subquestionKey);
    if (setting) setting[field] = raw;
  } else state.picks[index][field] = raw;
  if (field === "keys" || field === "variantIndex") synchronizeSubQuestions(EXAMS[state.grade][index], state.picks[index]);
  updateSetupRow(index);
  updateExamRow(index);
}

function clearAnimation() {
  if (state.animationTimer) clearInterval(state.animationTimer);
  if (state.animationTimeout) clearTimeout(state.animationTimeout);
  state.animationTimer = null;
  state.animationTimeout = null;
  setAnimationStatus("");
}

function setAnimationStatus(text) {
  const status = app.querySelector(".current-animation-status");
  if (status) status.textContent = text;
}

function animateRandom(index) {
  clearAnimation();
  const question = EXAMS[state.grade][index];
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    state.picks[index] = randomPick(question);
    updateExamRow(index);
    setAnimationStatus("Question selected.");
    return;
  }
  setAnimationStatus("Shuffling question choices…");
  state.picks[index] = randomPick(question);
  updateExamRow(index);
  state.animationTimer = setInterval(() => {
    state.picks[index] = randomPick(question);
    updateExamRow(index);
  }, 140);
  state.animationTimeout = setTimeout(() => {
    clearAnimation();
    state.picks[index] = randomPick(question);
    updateExamRow(index);
    setAnimationStatus("Question selected.");
  }, 4000);
}

async function openNext() {
  const last = EXAMS[state.grade].length - 1;
  if (state.index === last) {
    if (state.user && state.attemptId) {
      await api(`/api/attempts/${state.attemptId}/finish`, {
        method: "POST",
        body: { questions: state.picks.map((_, index) => snapshotQuestion(index)) }
      });
      await loadRecords();
      state.attemptId = null;
      state.attemptGrade = null;
    }
    state.page = "finished";
    render();
    return;
  }
  state.index += 1;
  render();
}

async function toggleDone(index) {
  if (!state.user || !state.attemptId) return;
  await api(`/api/attempts/${state.attemptId}/questions`, {
    method: "PUT",
    body: {
      questionIndex: index,
      question: snapshotQuestion(index),
      markedDone: true
    }
  });
  await loadRecords();
  render();
}

async function handleClick(event) {
  const button = event.target.closest("[data-action]");
  if (!button || button.disabled || state.busy) return;
  const action = button.dataset.action;
  const index = Number(button.dataset.index);

  if (action !== "random-current") clearAnimation();

  state.busy = true;
  try {
    if (action === "login") {
      state.page = "login";
      state.loginMode = "teacher";
      state.registering = false;
    } else if (action === "login-teacher") {
      state.loginMode = "teacher";
    } else if (action === "login-student") {
      state.loginMode = "student";
    } else if (action === "toggle-register") {
      state.registering = !state.registering;
    } else if (action === "logout") {
      await api("/api/auth/logout", { method: "POST" });
      state.user = null;
      state.students = [];
      state.studentId = null;
      state.records = [];
      state.attemptId = null;
      state.attemptGrade = null;
      state.reviewOnly = false;
      state.lastAccessCode = "";
      state.page = "home";
    } else if (action === "select-student") {
      state.studentId = Number(button.dataset.studentId);
      await loadRecords();
      state.page = "home";
    } else if (action === "delete-student") {
      if (!window.confirm("Delete this student and all of their exam records?")) return;
      await api(`/api/students/${Number(button.dataset.studentId)}`, { method: "DELETE" });
      state.students = state.students.filter((student) => student.id !== Number(button.dataset.studentId));
      if (state.studentId === Number(button.dataset.studentId)) {
        state.studentId = null;
        state.records = [];
      }
    } else if (action === "records") {
      await loadRecords();
      state.page = "records";
    } else if (action === "resume-record") {
      const attempt = state.records.find((record) => record.id === button.dataset.attemptId);
      if (!attempt) throw new Error("That exam record could not be found.");
      state.grade = attempt.grade;
      const saved = new Map(attempt.items.map((item) => [item.questionIndex, item.question]));
      state.picks = EXAMS[state.grade].map((question, questionIndex) => {
        const snapshot = saved.get(questionIndex);
        return snapshot ? pickFromSnapshot(question, snapshot) : randomPick(question);
      });
      state.attemptId = null;
      state.attemptGrade = null;
      state.reviewOnly = false;
      state.page = "setup";
    } else if (action === "grade") {
      state.grade = Number(button.dataset.grade);
      if (!EXAMS[state.grade]) return;
      state.picks = makeInitialPicks(state.grade);
      state.page = "setup";
    } else if (action === "home") {
      state.attemptId = null;
      state.attemptGrade = null;
      state.reviewOnly = false;
      state.page = "home";
    } else if (action === "setup") {
      state.page = "setup";
    } else if (action === "random-all") {
      state.picks = makeInitialPicks(state.grade);
    } else if (action === "random-row") {
      state.picks[index] = randomPick(EXAMS[state.grade][index]);
    } else if (action === "start-exam") {
      state.reviewOnly = false;
      await beginAttempt();
      state.index = 0;
      state.page = "exam";
    } else if (action === "review-exam") {
      state.attemptId = null;
      state.attemptGrade = null;
      state.reviewOnly = true;
      state.index = 0;
      state.page = "exam";
    } else if (action === "random-current") {
      animateRandom(state.index);
      return;
    } else if (action === "previous") {
      state.index = Math.max(0, state.index - 1);
    } else if (action === "next") {
      await openNext();
      return;
    } else if (action === "jump") {
      state.index = index;
    } else if (action === "toggle-done") {
      await toggleDone(index);
      return;
    } else {
      return;
    }
    state.notice = "";
    render();
  } catch (error) {
    showNotice(error.message);
  } finally {
    state.busy = false;
  }
}

app.addEventListener("click", handleClick);
app.addEventListener("submit", handleSubmit);
app.addEventListener("change", (event) => {
  const target = event.target;
  if (target.matches("select[data-field]")) {
    clearAnimation();
    updatePickFromSelect(target);
  } else if (target.matches("[data-record-sort]")) {
    state.recordSort = target.value;
    render();
  }
});

validateExamData();
loadAccount().then(() => render()).catch(() => {
  state.staticMode = true;
  state.user = null;
  state.progressWarning = "";
  render();
});
