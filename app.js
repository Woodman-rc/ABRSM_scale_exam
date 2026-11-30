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

const STORAGE_KEY = "abrsm-scale-exam-progress-v1";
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
  grade: null,
  picks: [],
  index: 0,
  completed: {},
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

function hasShuffleOptions(question) {
  const choices = choicesFor(question);
  return choices.keys.length > 1 || choices.variants.length > 1 || choices.hands.length > 1 || choices.articulation.length > 1 || choices.minorTypes.length > 1;
}

function randomPick(question) {
  const choices = choicesFor(question);
  const variantIndex = choices.variants.length ? Math.floor(Math.random() * choices.variants.length) : -1;
  return {
    keys: choices.keys.length ? randomItem(choices.keys) : [],
    variantIndex,
    hands: choices.hands.length ? randomItem(choices.hands) : (question.hands?.[0] || ""),
    articulation: choices.articulation.length ? randomItem(choices.articulation) : (question.articulation?.[0] || ""),
    minorType: choices.minorTypes.length ? randomItem(choices.minorTypes) : ""
  };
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

function selectField({ index, field, label, options, value, placeholder, disabled = false, format = (item) => item }) {
  if (!options.length) return "";
  const hasValue = Array.isArray(value) ? value.length > 0 : Boolean(value);
  const optionMarkup = options.map((option) => {
    const optionValue = Array.isArray(option) ? option.join("|") : option;
    const currentValue = Array.isArray(value) ? value.join("|") : value;
    return `<option value="${escapeHtml(optionValue)}"${selected(optionValue, currentValue)}>${escapeHtml(format(option))}</option>`;
  }).join("");
  const placeholderMarkup = hasValue ? "" : `<option value="" selected disabled>${escapeHtml(placeholder)}</option>`;
  return `<label class="field-label">${escapeHtml(label)}
    <select data-index="${index}" data-field="${field}"${disabled || (options.length === 1 && hasValue) ? " disabled" : ""}>${placeholderMarkup}${optionMarkup}</select>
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
    }),
    selectField({
      index,
      field: "articulation",
      label: "Articulation",
      options: choices.articulation,
      value: pick.articulation,
      placeholder: "Choose articulation",
      format: titleCase
    }),
    selectField({
      index,
      field: "minorType",
      label: "Minor form",
      options: choices.minorTypes,
      value: pick.minorType,
      placeholder: "Choose minor form",
      format: titleCase
    })
  ];
  return fields.filter(Boolean).join("");
}

function questionSummary(question, pick, includeSection = true) {
  const keyText = displayedKeys(question, pick);
  const tags = [pick.articulation, handLabel(pick.hands), minorLabel(pick.minorType)].filter(Boolean);
  const sectionText = includeSection ? `${question.section} · ` : "";
  return `${sectionText}${keyText}${tags.length ? ` · ${tags.join(" · ")}` : ""}`;
}

function renderNotice() {
  return state.progressWarning
    ? `<p class="notice" role="status">${escapeHtml(state.progressWarning)}</p>`
    : "";
}

function renderHome() {
  const grades = Array.from({ length: GRADE_COUNT }, (_, i) => i + 1);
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
      <h1>Build your exam</h1>
    </section>
    <div class="setup-toolbar">
      <div class="setup-actions">
        <button class="button button-secondary" data-action="random-all">Random all</button>
        <button class="button button-primary" data-action="start-exam">Start exam</button>
        <button class="text-button danger-button" data-action="clear-progress">Clear saved progress for Grade ${state.grade}</button>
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
  return `<section id="exam-current" class="exam-question">
    <div class="exam-question-top">
      <span class="question-counter">Question ${index + 1} of ${EXAMS[state.grade].length}</span>
      <button class="button button-secondary" data-action="random-current" data-index="${index}"${hasShuffleOptions(question) ? "" : " disabled"}>Random this question</button>
    </div>
    <p class="current-animation-status" role="status" aria-live="polite"></p>
    <h1 class="result-title">${escapeHtml(displayedKeys(question, pick))}</h1>
    <p class="section-subtitle">${escapeHtml(question.section)}</p>
    <div class="result-tags">
      <span class="result-tag hand-tag">${escapeHtml(handLabel(pick.hands))}</span>
      <span class="result-tag minor-type-tag"${pick.minorType ? "" : " hidden"}>${escapeHtml(minorLabel(pick.minorType))}</span>
      <span class="result-tag articulation-tag"${pick.articulation ? "" : " hidden"}>${escapeHtml(titleCase(pick.articulation))}</span>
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
  const target = container.querySelector(".row-result");
  if (target) target.textContent = questionSummary(question, pick, false);
  updateFields(index, container);
  const title = container.querySelector(".result-title");
  if (title) title.textContent = displayedKeys(question, pick);
  const hand = container.querySelector(".hand-tag");
  if (hand) hand.textContent = handLabel(pick.hands);
  const minorType = container.querySelector(".minor-type-tag");
  if (minorType) {
    minorType.textContent = minorLabel(pick.minorType);
    minorType.hidden = !pick.minorType;
  }
  const articulation = container.querySelector(".articulation-tag");
  if (articulation) {
    articulation.textContent = titleCase(pick.articulation);
    articulation.hidden = !pick.articulation;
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
}

function updatePickFromSelect(select) {
  const index = Number(select.dataset.index);
  const field = select.dataset.field;
  const raw = select.value;
  if (field === "keys") state.picks[index][field] = raw ? raw.split("|") : [];
  else if (field === "variantIndex") state.picks[index][field] = raw === "" ? -1 : Number(raw);
  else state.picks[index][field] = raw;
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

function openNext() {
  const last = EXAMS[state.grade].length - 1;
  if (state.index === last) {
    state.page = "finished";
    render();
    return;
  }
  state.index += 1;
  render();
}

function toggleDone(index) {
  const done = gradeProgress(state.grade);
  const wasDone = done.has(index);
  if (wasDone) done.delete(index);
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

  if (action !== "random-current") clearAnimation();

  if (action === "grade") {
    state.grade = Number(button.dataset.grade);
    state.picks = makeInitialPicks(state.grade);
    state.page = "setup";
  } else if (action === "home") {
    state.page = "home";
  } else if (action === "setup") {
    state.page = "setup";
  } else if (action === "random-all") {
    state.picks = makeInitialPicks(state.grade);
  } else if (action === "random-row") {
    state.picks[index] = randomPick(EXAMS[state.grade][index]);
  } else if (action === "start-exam") {
    state.index = 0;
    state.page = "exam";
  } else if (action === "review-exam") {
    state.index = 0;
    state.page = "exam";
  } else if (action === "random-current") {
    animateRandom(state.index);
    return;
  } else if (action === "previous") {
    state.index = Math.max(0, state.index - 1);
  } else if (action === "next") {
    openNext();
    return;
  } else if (action === "jump") {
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
  if (target.matches("select[data-field]")) {
    clearAnimation();
    updatePickFromSelect(target);
  }
});

validateExamData();
readProgress();
render();
