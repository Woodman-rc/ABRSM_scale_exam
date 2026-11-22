const EXAMS = {
  3: [
    { section: "Scales (similar motion)", count: 1, keys: ["D", "A"], quality: "major", hands: ["both"] },
    { section: "Scales (similar motion)", count: 1, keys: ["E", "G"], quality: "minor", hands: ["both"] },
    { section: "Scales (similar motion)", count: 1, keys: ["Bb", "Eb"], quality: "major", hands: ["left", "right"] },
    { section: "Scales (similar motion)", count: 1, keys: ["B", "C"], quality: "minor", hands: ["left", "right"] },
    { section: "Contrary-motion scale", count: 1, keys: ["E"], quality: "major" },
    { section: "Chromatic contrary-motion scale", count: 0, keys: ["D"], note: "Starting on D" },
    { section: "Arpeggios", count: 1, keys: ["D", "A"], quality: "major", hands: ["both"] },
    { section: "Arpeggios", count: 1, keys: ["E", "G"], quality: "minor", hands: ["both"] },
    { section: "Arpeggios", count: 1, keys: ["Bb", "Eb"], quality: "major", hands: ["left", "right"] },
    { section: "Arpeggios", count: 1, keys: ["B", "C"], quality: "minor", hands: ["left", "right"] }
  ],
  5: [
    { section: "Scales (similar motion)", count: 2, keys: ["A", "E", "B", "F#", "Db"], quality: "majors", hands: ["both"] },
    { section: "Scales (similar motion)", count: 2, keys: ["F#", "C#", "G#", "Eb", "Bb"], quality: "minors", hands: ["both"] },
    { section: "Staccato scales", count: 1, keys: ["Ab"], quality: "major", hands: ["left", "right"] },
    { section: "Staccato scales", count: 1, keys: ["F"], quality: "minor", hands: ["left", "right"] },
    { section: "Contrary-motion scales", count: 1, keys: ["Db"], quality: "major" },
    { section: "Contrary-motion scales", count: 1, keys: ["C#"], quality: "minor" },
    { section: "Chromatic contrary-motion scale", count: 0, keys: ["F#", "A#"], note: "Starting on F# (left hand) and A# (right hand)" },
    { section: "Arpeggios", count: 2, keys: ["A", "E", "B", "F#", "Ab", "Db"], quality: "majors", hands: ["both"] },
    { section: "Arpeggios", count: 2, keys: ["F#", "C#", "G#", "Eb", "F", "Bb"], quality: "minors", hands: ["both"] },
    { section: "Diminished seventh", count: 0, keys: ["B"], hands: ["left", "right"], note: "Starting on B" }
  ],
  6: [
    { section: "Scales (similar motion)", count: 1, keys: ["D", "F", "Ab", "B"], quality: "major", hands: ["both"], additional: ["legato", "staccato"] },
    { section: "Scales (similar motion)", count: 1, keys: ["D", "F", "G#", "B"], quality: "minor", hands: ["both"], additional: ["legato", "staccato"] },
    { section: "Contrary-motion scales", count: 1, keys: ["D", "F", "Ab", "B"], quality: "major" },
    { section: "Contrary-motion scales", count: 1, keys: ["D", "F", "G#", "B"], quality: "minor" },
    { section: "Chromatic scales (similar motion)", count: 0, keys: ["G#"], hands: ["both"], additional: ["legato", "staccato"], note: "Starting on G#" },
    { section: "Chromatic scales (similar motion)", count: 0, keys: ["B"], hands: ["both"], additional: ["legato", "staccato"], note: "Starting on B" },
    { section: "Arpeggios", count: 1, keys: ["D", "F", "Ab", "B"], quality: "major", hands: ["both"] },
    { section: "Arpeggios", count: 1, keys: ["D", "F", "G#", "B"], quality: "minor", hands: ["both"] },
    { section: "Dominant seventh", count: 0, keys: ["D", "F", "Ab", "B"], hands: ["both"], note: "In the keys of D, F, Ab and B" },
    { section: "Diminished seventh", count: 0, keys: ["G#"], hands: ["both"], note: "Starting on G#" },
    { section: "Diminished seventh", count: 0, keys: ["B"], hands: ["both"], note: "Starting on B" }
  ]
};

const STORAGE_KEY = "abrsm-scale-exam-progress-v1";
const app = document.querySelector("#app");
const state = {
  page: "home",
  grade: null,
  mode: "all",
  picks: [],
  index: 0,
  pendingIndex: null,
  completed: {},
  progressWarning: "",
  animationTimer: null,
  animationTimeout: null
};

function readProgress() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    state.completed = saved ? JSON.parse(saved) : {};
    if (!state.completed || typeof state.completed !== "object" || Array.isArray(state.completed)) {
      state.completed = {};
      state.progressWarning = "Saved progress could not be read. New progress will be saved if browser storage is available.";
    }
  } catch {
    state.completed = {};
    state.progressWarning = "Progress storage is unavailable. You can still use the practice questions.";
  }
}

function saveProgress() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.completed));
    state.progressWarning = "";
  } catch {
    state.progressWarning = "Progress could not be saved in this browser.";
  }
}

function gradeProgress(grade) {
  return new Set(state.completed[grade] || []);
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
  return {
    keys: combinations(question.keys || [], question.count || 0),
    hands: (question.hands || []).filter((hand) => hand === "left" || hand === "right"),
    additional: question.additional || []
  };
}

function randomPick(question) {
  const choices = choicesFor(question);
  return {
    keys: choices.keys.length ? randomItem(choices.keys) : [],
    hands: question.hands?.[0] === "both" ? "both" : (choices.hands.length ? randomItem(choices.hands) : ""),
    additional: choices.additional.length ? randomItem(choices.additional) : ""
  };
}

function makeInitialPicks(grade) {
  return EXAMS[grade].map((question) => randomPick(question));
}

function displayedKeys(question, pick) {
  if (pick.keys.length) {
    return `${pick.keys.join(", ")} ${question.quality || ""}`.trim();
  }
  return question.note || "No key selection";
}

function handLabel(hand) {
  if (hand === "both") return "Hands together";
  if (hand === "left") return "Left hand";
  if (hand === "right") return "Right hand";
  return "";
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function selected(value, current) {
  return value === current ? " selected" : "";
}

function selectField({ index, field, label, options, value, disabled = false, format = (item) => item }) {
  if (!options.length) return "";
  const optionMarkup = options.map((option) => {
    const optionValue = Array.isArray(option) ? option.join("|") : option;
    const currentValue = Array.isArray(value) ? value.join("|") : value;
    return `<option value="${escapeHtml(optionValue)}"${selected(optionValue, currentValue)}>${escapeHtml(format(option))}</option>`;
  }).join("");
  return `<label class="field-label">${escapeHtml(label)}
    <select data-index="${index}" data-field="${field}"${disabled || options.length === 1 ? " disabled" : ""}>${optionMarkup}</select>
  </label>`;
}

function fieldsMarkup(index, question, pick) {
  const choices = choicesFor(question);
  const fields = [
    selectField({
      index,
      field: "keys",
      label: question.count > 1 ? "Choose keys" : "Choose key",
      options: choices.keys,
      value: pick.keys,
      format: (keys) => `${keys.join(", ")} ${question.quality || ""}`.trim()
    }),
    selectField({
      index,
      field: "hands",
      label: "Hand",
      options: choices.hands,
      value: pick.hands,
      format: (hand) => handLabel(hand)
    }),
    selectField({
      index,
      field: "additional",
      label: "Articulation",
      options: choices.additional,
      value: pick.additional,
      format: (item) => item.charAt(0).toUpperCase() + item.slice(1)
    })
  ];
  return fields.filter(Boolean).join("");
}

function questionSummary(question, pick, includeSection = true) {
  const keyText = displayedKeys(question, pick);
  const tags = [pick.additional, handLabel(pick.hands)].filter(Boolean);
  return `${includeSection ? `${question.section} · ` : ""}${keyText}${tags.length ? ` · ${tags.join(" · ")}` : ""}`;
}

function renderNotice() {
  return state.progressWarning
    ? `<p class="notice" role="status">${escapeHtml(state.progressWarning)}</p>`
    : "";
}

function renderHome() {
  const grades = Array.from({ length: 8 }, (_, i) => i + 1);
  app.innerHTML = `${renderNotice()}
    <section class="intro">
      <p class="eyebrow">ABRSM piano</p>
      <h1>Scale exam practice</h1>
      <p>Choose a grade to build a realistic scales and arpeggios question list.</p>
    </section>
    <section aria-labelledby="grade-heading">
      <h2 id="grade-heading">Select exam grade</h2>
      <div class="grade-grid">
        ${grades.map((grade) => {
          const enabled = Boolean(EXAMS[grade]);
          const completedCount = enabled ? gradeProgress(grade).size : 0;
          const total = enabled ? EXAMS[grade].length : 0;
          return `<button class="grade-card${enabled ? "" : " grade-card-disabled"}" data-action="grade" data-grade="${grade}"${enabled ? "" : " disabled"}>
            <span class="grade-label">Grade</span>
            <span class="grade-number">${grade}</span>
            <span class="grade-progress">${enabled ? `${completedCount} of ${total} questions completed` : "Coming later"}</span>
          </button>`;
        }).join("")}
      </div>
    </section>
    <p class="privacy-note">Progress stays in this browser on this device.</p>`;
}

function renderQuestionFields(index, question, pick) {
  return `<div class="question-fields">${fieldsMarkup(index, question, pick)}</div>`;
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
      <p class="eyebrow">Build your exam</p>
      <h1>Choose how to prepare</h1>
      <p>Randomize everything, or adjust the question for any row. You can still change questions during the exam.</p>
    </section>
    <div class="setup-toolbar">
      <button class="button button-secondary" data-action="random-all">Random all</button>
      <fieldset class="mode-options">
        <legend>Question flow</legend>
        <label><input type="radio" name="mode" value="all"${state.mode === "all" ? " checked" : ""}> Prepare all questions</label>
        <label><input type="radio" name="mode" value="step"${state.mode === "step" ? " checked" : ""}> Choose one at a time</label>
      </fieldset>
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
    <div class="setup-bottom">
      <button class="button button-primary" data-action="start-exam">Start exam</button>
      <button class="text-button danger-button" data-action="clear-progress">Clear saved progress for Grade ${state.grade}</button>
    </div>`;
}

function questionDisplay(question, pick, index, done) {
  return `<section id="exam-current" class="exam-question">
    <div class="exam-question-top">
      <span class="question-counter">Question ${index + 1} of ${EXAMS[state.grade].length}</span>
      <button class="button button-secondary" data-action="random-current" data-index="${index}">Random this question</button>
    </div>
    <p class="current-animation-status" role="status" aria-live="polite"></p>
    <h1 class="result-title">${escapeHtml(displayedKeys(question, pick))}</h1>
    <p class="section-subtitle">${escapeHtml(question.section)}</p>
    <div class="result-tags">
      <span class="result-tag hand-tag">${escapeHtml(handLabel(pick.hands))}</span>
      <span class="result-tag additional-tag"${pick.additional ? "" : " hidden"}>${escapeHtml(pick.additional ? pick.additional.charAt(0).toUpperCase() + pick.additional.slice(1) : "")}</span>
    </div>
    <div class="exam-fields">${fieldsMarkup(index, question, pick)}</div>
    <button class="completion-toggle${done ? " is-done" : ""}" data-action="toggle-done" data-index="${index}" aria-pressed="${done}">
      ${done ? "✓ Completed" : "Mark question as done"}
    </button>
  </section>`;
}

function sidebar() {
  const questions = EXAMS[state.grade];
  const done = gradeProgress(state.grade);
  return `<aside class="exam-sidebar" aria-label="Exam questions">
    <h2>Questions</h2>
    <ol>
      ${questions.map((question, index) => {
        const answer = state.mode === "all" || index <= state.index;
        const active = index === state.index;
        const summary = answer ? questionSummary(question, state.picks[index], false) : "Question not revealed";
        const label = `${question.section}: ${summary}${done.has(index) ? ", completed" : ""}`;
        return `<li>
          <button class="sidebar-question${active ? " is-current" : ""}${done.has(index) ? " is-done" : ""}" data-action="jump" data-index="${index}"${state.mode === "step" && index > state.index ? " disabled" : ""} aria-current="${active ? "step" : "false"}">
            <span class="sidebar-number">${index + 1}</span>
            <span class="sidebar-text">${escapeHtml(label)}</span>
          </button>
        </li>`;
      }).join("")}
    </ol>
  </aside>`;
}

function pendingSetup() {
  if (state.pendingIndex === null) return "";
  const index = state.pendingIndex;
  const question = EXAMS[state.grade][index];
  return `<section id="pending-question" class="pending-card" aria-labelledby="pending-title">
    <p class="eyebrow">Next question</p>
    <h2 id="pending-title">${escapeHtml(question.section)}</h2>
    <p class="row-result pending-result">${escapeHtml(questionSummary(question, state.picks[index], false))}</p>
    ${renderQuestionFields(index, question, state.picks[index])}
    <div class="pending-actions">
      <button class="button button-secondary" data-action="random-pending" data-index="${index}">Random &amp; reveal</button>
      <button class="button button-primary" data-action="reveal-pending" data-index="${index}">Use selected question</button>
      <button class="text-button" data-action="cancel-pending">Stay on this question</button>
    </div>
    <p class="animation-status" role="status" aria-live="polite"></p>
  </section>`;
}

function renderExam() {
  const questions = EXAMS[state.grade];
  const done = gradeProgress(state.grade);
  const question = questions[state.index];
  const nextButton = state.mode === "step" && state.index < questions.length - 1
    ? "Configure next scale"
    : state.index < questions.length - 1 ? "Next scale" : "Finish exam";
  app.innerHTML = `${renderNotice()}
    <div class="page-top">
      <button class="text-button" data-action="setup">← Question setup</button>
      <span class="grade-pill">Grade ${state.grade}</span>
    </div>
    <div class="exam-layout">
      <div class="exam-main">
        ${questionDisplay(question, state.picks[state.index], state.index, done.has(state.index))}
        ${pendingSetup()}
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
      <p>You marked ${doneCount} of ${EXAMS[state.grade].length} questions as done for Grade ${state.grade}.</p>
      <div class="finished-actions">
        <button class="button button-primary" data-action="review-exam">Review questions</button>
        <button class="button button-secondary" data-action="setup">Back to question setup</button>
      </div>
    </section>`;
}

function render() {
  if (state.page === "home") renderHome();
  if (state.page === "setup") renderSetup();
  if (state.page === "exam") renderExam();
  if (state.page === "finished") renderFinished();
  app.focus({ preventScroll: true });
}

function updateQuestionSummary(index, container) {
  const question = EXAMS[state.grade][index];
  const pick = state.picks[index];
  const target = container.querySelector(".row-result, .pending-result");
  if (target) target.textContent = questionSummary(question, pick, false);
  updateFields(index, container);
  const title = container.querySelector(".result-title");
  if (title) title.textContent = displayedKeys(question, pick);
  const hand = container.querySelector(".hand-tag");
  if (hand) hand.textContent = handLabel(pick.hands);
  const additional = container.querySelector(".additional-tag");
  if (additional) {
    additional.textContent = pick.additional ? pick.additional.charAt(0).toUpperCase() + pick.additional.slice(1) : "";
    additional.hidden = !pick.additional;
  }
}

function updateFields(index, container) {
  for (const select of container.querySelectorAll("select[data-field]")) {
    if (Number(select.dataset.index) !== index) continue;
    const value = state.picks[index][select.dataset.field];
    select.value = Array.isArray(value) ? value.join("|") : value;
  }
}

function updateSetupRow(index) {
  const row = app.querySelector(`.row-card select[data-index="${index}"]`)?.closest(".row-card");
  if (row) updateQuestionSummary(index, row);
}

function updateExamRow(index) {
  if (index === state.index) {
    const current = app.querySelector("#exam-current");
    if (current) updateQuestionSummary(index, current);
  }
  if (index === state.pendingIndex) {
    const pending = app.querySelector("#pending-question");
    if (pending) updateQuestionSummary(index, pending);
  }
}

function updatePickFromSelect(select) {
  const index = Number(select.dataset.index);
  const field = select.dataset.field;
  const raw = select.value;
  state.picks[index][field] = field === "keys" ? (raw ? raw.split("|") : []) : raw;
  updateSetupRow(index);
  updateExamRow(index);
}

function clearAnimation() {
  if (state.animationTimer) clearInterval(state.animationTimer);
  if (state.animationTimeout) clearTimeout(state.animationTimeout);
  state.animationTimer = null;
  state.animationTimeout = null;
}

function setAnimationStatus(text, index) {
  const selector = index === state.pendingIndex ? ".animation-status" : ".current-animation-status";
  const status = app.querySelector(selector);
  if (status) status.textContent = text;
}

function animateRandom(index, revealAfter) {
  clearAnimation();
  const question = EXAMS[state.grade][index];
  const status = app.querySelector(".animation-status");
  if (status) status.textContent = "Shuffling question choices…";
  state.picks[index] = randomPick(question);
  updateExamRow(index);
  state.animationTimer = setInterval(() => {
    state.picks[index] = randomPick(question);
    updateExamRow(index);
  }, 140);
  state.animationTimeout = setTimeout(() => {
    clearAnimation();
    state.picks[index] = randomPick(question);
    if (revealAfter) {
      state.index = index;
      state.pendingIndex = null;
      render();
    } else {
      updateExamRow(index);
      setAnimationStatus("Question selected.", index);
    }
  }, 4000);
}

function openNext() {
  const last = EXAMS[state.grade].length - 1;
  if (state.index === last) {
    state.pendingIndex = null;
    state.page = "finished";
    render();
    return;
  }
  if (state.mode === "step") {
    state.pendingIndex = state.index + 1;
    render();
    app.querySelector("#pending-question")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    app.querySelector("#pending-title")?.focus({ preventScroll: true });
    return;
  }
  state.index += 1;
  render();
}

function toggleDone(index) {
  const done = gradeProgress(state.grade);
  if (done.has(index)) done.delete(index);
  else done.add(index);
  state.completed[state.grade] = Array.from(done).sort((a, b) => a - b);
  saveProgress();
  render();
}

function handleClick(event) {
  const button = event.target.closest("[data-action]");
  if (!button || button.disabled) return;
  const action = button.dataset.action;
  const index = Number(button.dataset.index);

  if (action !== "random-pending" && action !== "random-current") clearAnimation();

  if (action === "grade") {
    state.grade = Number(button.dataset.grade);
    state.picks = makeInitialPicks(state.grade);
    state.mode = "all";
    state.page = "setup";
  } else if (action === "home") {
    state.page = "home";
  } else if (action === "setup") {
    state.pendingIndex = null;
    state.page = "setup";
  } else if (action === "random-all") {
    state.picks = makeInitialPicks(state.grade);
  } else if (action === "random-row") {
    state.picks[index] = randomPick(EXAMS[state.grade][index]);
  } else if (action === "start-exam") {
    state.index = 0;
    state.pendingIndex = null;
    state.page = "exam";
  } else if (action === "review-exam") {
    state.index = 0;
    state.page = "exam";
  } else if (action === "random-current") {
    if (state.mode === "step") {
      animateRandom(state.index, false);
      return;
    }
    state.picks[state.index] = randomPick(EXAMS[state.grade][state.index]);
  } else if (action === "random-pending") {
    animateRandom(index, true);
    return;
  } else if (action === "reveal-pending") {
    clearAnimation();
    state.index = index;
    state.pendingIndex = null;
  } else if (action === "cancel-pending") {
    state.pendingIndex = null;
  } else if (action === "previous") {
    state.pendingIndex = null;
    state.index = Math.max(0, state.index - 1);
  } else if (action === "next") {
    openNext();
    return;
  } else if (action === "jump") {
    state.pendingIndex = null;
    state.index = index;
  } else if (action === "toggle-done") {
    toggleDone(index);
    return;
  } else if (action === "clear-progress") {
    if (window.confirm(`Clear saved progress for Grade ${state.grade}?`)) {
      delete state.completed[state.grade];
      saveProgress();
    } else {
      return;
    }
  }
  render();
}

app.addEventListener("click", handleClick);
app.addEventListener("change", (event) => {
  const target = event.target;
  if (target.matches('input[name="mode"]')) {
    state.mode = target.value;
    return;
  }
  if (target.matches("select[data-field]")) {
    clearAnimation();
    updatePickFromSelect(target);
    setAnimationStatus("", Number(target.dataset.index));
  }
});

readProgress();
render();
