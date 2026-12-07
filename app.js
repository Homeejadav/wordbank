const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const STORAGE_KEY = "abcd-daily-words";
const WORD_LIMIT = 40;
// 10-digit Indian mobile, so the wa.me link uses country code 91.
const WHATSAPP_PHONE = "919510750708";
const WHATSAPP_DISPLAY = "9510750708";
const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];
const IDEAS = [
  "Animals",
  "Food you like",
  "Things outside",
  "Places",
  "Actions",
  "Feelings",
  "People",
  "Toys and games",
  "Colors",
  "Weather",
  "At school",
  "At home",
  "Nature",
  "Clothes",
  "Sounds",
  "Jobs",
];

const app = document.querySelector("#app");

let ideaShift = 0;
let focusDate = null;
let calendarMonth = "";
let clearArmed = false;
let animating = false;
let shouldCelebrate = false;
let focusAfter = null;
let celebrateFrame = 0;

function todayKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addDays(key, delta) {
  const [year, month, day] = key.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + delta);
  return todayKey(date);
}

function shiftMonth(ym, delta) {
  const [year, month] = ym.split("-").map(Number);
  const date = new Date(year, month - 1 + delta, 1);
  const nextMonth = String(date.getMonth() + 1).padStart(2, "0");
  return `${date.getFullYear()}-${nextMonth}`;
}

function formatDay(key) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatMonth(ym) {
  const [year, month] = ym.split("-").map(Number);
  return new Date(year, month - 1, 1).toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });
}

function blankWords() {
  return LETTERS.map(() => "");
}

function cleanWord(value) {
  return String(value).replace(/\s+/g, " ").trim().slice(0, WORD_LIMIT);
}

function cleanWords(value) {
  const source = Array.isArray(value) ? value : [];
  return LETTERS.map((_, index) => cleanWord(source[index] || ""));
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function isDayKey(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function emptyState() {
  return {
    days: [],
    words: blankWords(),
    cursor: 0,
    cursorDate: todayKey(),
    phase: "practice",
  };
}

function cleanDays(value) {
  if (!Array.isArray(value)) {
    return [];
  }

  const days = value
    .filter((day) => day && isDayKey(day.date) && Array.isArray(day.words))
    .map((day) => ({ date: day.date, words: cleanWords(day.words) }))
    .filter((day) => day.words.every(Boolean));

  const byDate = new Map(days.map((day) => [day.date, day]));
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return emptyState();
    }

    const data = JSON.parse(raw);
    const days = cleanDays(data.days);
    const today = todayKey();

    if (data.cursorDate !== today) {
      return {
        days,
        words: blankWords(),
        cursor: 0,
        cursorDate: today,
        phase: "practice",
      };
    }

    const phase = data.phase === "summary" ? "summary" : "practice";
    const cursor = Number.isInteger(data.cursor) ? data.cursor : 0;
    return {
      days,
      words: cleanWords(data.words),
      cursor: clamp(cursor, 0, LETTERS.length - 1),
      cursorDate: today,
      phase: days.some((day) => day.date === today) || phase === "practice"
        ? phase
        : "practice",
    };
  } catch (error) {
    console.error("Could not read saved practice", error);
    return emptyState();
  }
}

let state = loadState();
let saveFailed = false;
let fieldError = false;
calendarMonth = todayKey().slice(0, 7);

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    saveFailed = false;
  } catch (error) {
    console.error("Could not save practice", error);
    saveFailed = true;
  }
}

function todayEntry() {
  return state.days.find((day) => day.date === todayKey()) || null;
}

function entryFor(date) {
  return state.days.find((day) => day.date === date) || null;
}

function streakCount(today) {
  const done = new Set(state.days.map((day) => day.date));
  let cursor = done.has(today) ? today : addDays(today, -1);
  let count = 0;

  while (done.has(cursor)) {
    count += 1;
    cursor = addDays(cursor, -1);
  }

  return count;
}

function streakLabel(count) {
  if (count <= 0) {
    return "";
  }
  if (count === 1) {
    return "1 day in a row";
  }
  return `${count} days in a row`;
}

function wordLines(words) {
  return LETTERS.map((letter, index) => `${letter} - ${words[index]}`);
}

function messageFor(entry) {
  return [formatDay(entry.date), "", ...wordLines(entry.words)].join("\n");
}

function whatsAppHref(entry) {
  return `https://wa.me/${WHATSAPP_PHONE}?text=${encodeURIComponent(messageFor(entry))}`;
}

function currentIdea() {
  const key = todayKey();
  let hash = 0;
  for (const char of key) {
    hash = (hash * 33 + char.charCodeAt(0)) % 997;
  }
  return IDEAS[(hash + ideaShift) % IDEAS.length];
}

function canVisit(index) {
  if (index < 0 || index >= LETTERS.length) {
    return false;
  }
  if (state.words[index]) {
    return true;
  }
  const firstEmpty = state.words.findIndex((word) => !word);
  return firstEmpty === -1 || index <= firstEmpty;
}

function keyStatus(index) {
  if (index === state.cursor) {
    return "now";
  }
  if (state.words[index]) {
    return "done";
  }
  return canVisit(index) ? "open" : "locked";
}

function activeDate() {
  const today = todayKey();
  if (focusDate && entryFor(focusDate)) {
    return focusDate;
  }
  return today;
}

function earliestMonth() {
  if (!state.days.length) {
    return todayKey().slice(0, 7);
  }
  return state.days[0].date.slice(0, 7);
}

function flameIcon() {
  return `
    <svg class="flame" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M12 2.2c.4 2.2-.2 3.8-1.3 5.2-1.4 1.8-2.2 3.2-2.2 5.1 0 2.6 1.8 4.3 4 4.3 2.7 0 4.7-2.2 4.7-5.4 0-2.2-1-3.8-1-3.8s.7 1.6.2 3.2c-.3-2.4-1.6-4.4-2.8-6.2-.8-1.2-1.4-2.4-1.6-2.4z"/>
      <path fill="currentColor" d="M12 20.2c-3.4 0-6-2.5-6-6.1 0-2.6 1.4-4.4 2.6-6.1.3 1.8 1.2 3 2.2 4.2-1 .8-1.6 1.9-1.6 3.2 0 1.8 1.3 3 2.8 3 1.8 0 3.1-1.5 3.1-3.6 0-.7-.2-1.5-.4-2.1 1.5 1.3 2.5 2.9 2.5 4.9 0 3.3-2.4 4.6-5.2 4.6z"/>
    </svg>
  `;
}

function chevron(direction) {
  const path = direction === "left"
    ? "M14.5 5.5 8 12l6.5 6.5"
    : "M9.5 5.5 16 12l-6.5 6.5";
  return `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="${path}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  `;
}

function sendIcon() {
  return `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M3.4 11.2 20.2 4.3c.8-.3 1.6.4 1.3 1.2l-4.8 15.2c-.3.9-1.5 1.1-2.1.3l-3.4-4.3-4.6 2.2c-.9.4-1.9-.3-1.7-1.3l.8-4.2-2.7-1.1c-.8-.3-.9-1.4-.6-2.1z"/>
    </svg>
  `;
}

function render() {
  if (!app) {
    throw new Error("Missing #app");
  }

  const today = todayKey();
  const savedToday = todayEntry();
  const showSummary = state.phase === "summary" && savedToday;
  const arrive = shouldCelebrate;
  shouldCelebrate = false;

  if (!calendarMonth) {
    calendarMonth = today.slice(0, 7);
  }
  const latestMonth = today.slice(0, 7);
  if (calendarMonth > latestMonth) {
    calendarMonth = latestMonth;
  }

  app.innerHTML = showSummary
    ? renderSummary(savedToday, arrive)
    : renderPractice();
  document.title = showSummary
    ? "A to Z · ABCD Daily"
    : `${LETTERS[state.cursor]} · ABCD Daily`;
  document.body.dataset.screen = showSummary ? "summary" : "practice";
  bind();

  const nextFocus = focusAfter;
  focusAfter = null;
  if (nextFocus) {
    document.getElementById(nextFocus)?.focus();
  } else if (!showSummary) {
    focusWord();
  } else if (arrive) {
    document.getElementById("send")?.focus();
  }

  if (arrive) {
    celebrate();
  }
}

function renderPractice() {
  const today = todayKey();
  const letter = LETTERS[state.cursor];
  const position = state.cursor + 1;
  const streak = streakLabel(streakCount(today));
  const isLast = state.cursor === LETTERS.length - 1;
  const hint = fieldError ? "Write a word for this letter." : "Write a word, then continue.";
  const hintClass = fieldError ? "hint error" : "hint";
  const draft = state.words[state.cursor];
  const nextLabel = isLast ? "Finish A to Z" : `Next · ${LETTERS[state.cursor + 1]}`;

  return `
    <header class="top">
      <div class="brand-row">
        <p class="brand">ABCD</p>
        <p class="date">${formatDay(today)}</p>
      </div>
      ${streak ? `<p class="streak">${flameIcon()}${streak}</p>` : ""}
    </header>
    <div class="stage" id="stage">
      ${renderArc()}
      <div class="hero">
        <h1 class="hero-letter" translate="no">${letter}</h1>
        <p class="kicker">${position} of ${LETTERS.length}</p>
      </div>
    </div>
    <div class="keys" role="group" aria-label="Letters">${renderKeys()}</div>
    <button type="button" class="idea" id="idea">
      <span>Idea</span>
      <strong>${escapeHtml(currentIdea())}</strong>
    </button>
    ${saveWarning()}
    <form class="writer" id="word-form">
      <label class="word-row${fieldError ? " invalid" : ""}">
        <span class="word-letter" translate="no">${letter}</span>
        <input
          id="word"
          name="word-${letter}"
          type="text"
          inputmode="text"
          enterkeyhint="${isLast ? "done" : "next"}"
          autocomplete="off"
          autocapitalize="words"
          maxlength="${WORD_LIMIT}"
          spellcheck="true"
          placeholder="Your word"
          aria-label="Word for ${letter}"
          aria-invalid="${fieldError ? "true" : "false"}"
          value="${escapeHtml(draft)}"
        />
        <span class="count-num${draft.length >= WORD_LIMIT - 8 ? " hot" : ""}" id="count">${draft.length}</span>
      </label>
      <p class="${hintClass}" ${fieldError ? 'role="alert"' : ""}>${hint}</p>
      <div class="actions">
        ${state.cursor > 0 ? '<button type="button" class="ghost" id="back">Back</button>' : ""}
        <button type="submit" class="primary" id="next">${nextLabel}</button>
        ${savedTodayButton()}
      </div>
    </form>
  `;
}

function savedTodayButton() {
  if (!todayEntry()) {
    return "";
  }
  return '<button type="button" class="text" id="summary">Today’s list</button>';
}

function renderArc() {
  const radius = 54;
  const circ = (2 * Math.PI * radius).toFixed(2);
  const progress = (state.cursor + 1) / LETTERS.length;
  const offset = (Number(circ) * (1 - progress)).toFixed(2);
  const value = progress > 0
    ? `<circle cx="60" cy="60" r="${radius}" fill="none" stroke="#0f6e56" stroke-width="7" stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${offset}" transform="rotate(-90 60 60)"/>`
    : "";

  return `
    <svg class="arc" viewBox="0 0 120 120" aria-hidden="true">
      <circle cx="60" cy="60" r="46" fill="rgba(255,252,247,0.78)"/>
      <circle cx="60" cy="60" r="${radius}" fill="none" stroke="rgba(26,23,20,0.08)" stroke-width="7"/>
      ${value}
    </svg>
  `;
}

function renderKeys() {
  return LETTERS.map((letter, index) => {
    const status = keyStatus(index);
    const current = status === "now" ? ' aria-current="true"' : "";
    const disabled = status === "locked" ? " disabled" : "";
    const done = status === "done" ? ", filled" : "";
    return `<button type="button" class="key ${status}" data-index="${index}" tabindex="-1"${disabled}${current} aria-label="${letter}${done}">${letter}</button>`;
  }).join("");
}

function renderSummary(savedToday, arrive) {
  const today = todayKey();
  const selected = activeDate();
  const entry = entryFor(selected) || savedToday;
  const viewingToday = entry.date === today;
  const streak = streakLabel(streakCount(today));
  const lines = entry.words.map((word, index) => {
    const letter = LETTERS[index];
    const body = viewingToday
      ? `<button type="button" data-edit="${index}">
          <span class="mark" translate="no">${letter}</span>
          <span class="written">${escapeHtml(word)}</span>
          <span class="edit-cue">Edit</span>
        </button>`
      : `<span class="mark" translate="no">${letter}</span>
         <span class="written">${escapeHtml(word)}</span>`;
    return `<li style="--i:${index}">${body}</li>`;
  }).join("");
  const title = viewingToday ? "Today" : formatDay(entry.date);
  const note = viewingToday ? "Tap a line to change it." : "A saved day.";

  return `
    <header class="top">
      <div class="brand-row">
        <p class="brand">ABCD</p>
        <p class="date">${formatDay(today)}</p>
      </div>
      <h1>A to Z</h1>
      ${streak ? `<p class="streak">${flameIcon()}${streak}</p>` : ""}
    </header>
    ${saveWarning()}
    <div class="actions">
      <a class="primary send" id="send" href="${whatsAppHref(entry)}" rel="noopener noreferrer">
        ${sendIcon()} Send on WhatsApp
      </a>
      <p class="send-to">To ${WHATSAPP_DISPLAY}</p>
      <button type="button" class="ghost" id="copy">Copy list</button>
      ${viewingToday
        ? '<button type="button" class="ghost" id="again">Practice again</button>'
        : '<button type="button" class="ghost" id="back-today">Back to today</button>'}
    </div>
    <div class="list-head">
      <h2 id="list-title" tabindex="-1">${title}</h2>
      <p class="tap-note">${note}</p>
    </div>
    <ol class="word-list${arrive ? " arrive" : ""}" aria-label="A to Z">${lines}</ol>
    ${renderCalendar(today, selected)}
  `;
}

function renderCalendar(today, selected) {
  const earliest = earliestMonth();
  const latest = today.slice(0, 7);
  const month = calendarMonth < earliest ? earliest : calendarMonth;
  calendarMonth = month;
  const [year, monthNumber] = month.split("-").map(Number);
  const first = new Date(year, monthNumber - 1, 1);
  const startPad = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthNumber, 0).getDate();
  const cells = [];

  for (let index = 0; index < startPad; index += 1) {
    cells.push('<span class="cell"></span>');
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const key = `${month}-${String(day).padStart(2, "0")}`;
    const saved = Boolean(entryFor(key));
    const classes = [
      "cell",
      saved ? "saved" : "",
      key === today ? "today" : "",
      key === selected ? "selected" : "",
    ].filter(Boolean).join(" ");

    if (!saved) {
      cells.push(`<span class="${classes}">${day}</span>`);
      continue;
    }

    const pressed = key === selected ? "true" : "false";
    cells.push(`
      <button type="button" class="${classes}" data-date="${key}" aria-pressed="${pressed}" aria-label="${formatDay(key)}">
        ${day}
      </button>
    `);
  }

  const weeks = WEEKDAYS.map((day) => `<span>${day}</span>`).join("");
  const dayCount = state.days.length;
  const dayWord = dayCount === 1 ? "day" : "days";

  return `
    <section class="history">
      <h2>${dayCount} ${dayWord} practiced</h2>
      <div class="month-bar">
        <button type="button" class="icon-btn" id="prev-month" aria-label="Previous month" ${month <= earliest ? "disabled" : ""}>
          ${chevron("left")}
        </button>
        <p>${formatMonth(month)}</p>
        <button type="button" class="icon-btn" id="next-month" aria-label="Next month" ${month >= latest ? "disabled" : ""}>
          ${chevron("right")}
        </button>
      </div>
      <div class="weekdays" aria-hidden="true">${weeks}</div>
      <div class="calendar">${cells.join("")}</div>
      <button type="button" class="text${clearArmed ? " danger" : ""}" id="clear">
        ${clearArmed ? "Tap again to clear every day" : "Clear saved days"}
      </button>
    </section>
  `;
}

function saveWarning() {
  if (!saveFailed) {
    return "";
  }

  return `
    <p class="warning">
      This phone could not save progress. It will reset if you close the page.
    </p>
  `;
}

function bind() {
  const form = document.querySelector("#word-form");
  const input = document.querySelector("#word");
  const stage = document.querySelector("#stage");

  form?.addEventListener("submit", goNext);
  document.querySelector("#back")?.addEventListener("click", goBack);
  document.querySelector("#again")?.addEventListener("click", practiceAgain);
  document.querySelector("#clear")?.addEventListener("click", clearDays);
  document.querySelector("#summary")?.addEventListener("click", showSummary);
  document.querySelector("#idea")?.addEventListener("click", cycleIdea);
  document.querySelector("#copy")?.addEventListener("click", copyList);
  document.querySelector("#back-today")?.addEventListener("click", showToday);
  document.querySelector("#prev-month")?.addEventListener("click", () => changeMonth(-1));
  document.querySelector("#next-month")?.addEventListener("click", () => changeMonth(1));

  document.querySelectorAll(".key").forEach((button) => {
    button.addEventListener("click", () => visit(Number(button.dataset.index)));
  });
  document.querySelectorAll("[data-edit]").forEach((button) => {
    button.addEventListener("click", () => editLetter(Number(button.dataset.edit)));
  });
  document.querySelectorAll("[data-date]").forEach((button) => {
    button.addEventListener("click", () => openDay(button.dataset.date));
  });

  input?.addEventListener("input", onWordInput);
  input?.addEventListener("keydown", onWordKeydown);
  if (stage) {
    bindSwipe(stage);
    stage.addEventListener("click", () => input?.focus());
  }
}

function focusWord() {
  const input = document.querySelector("#word");
  if (!input) {
    return;
  }
  input.focus();
  const end = input.value.length;
  input.setSelectionRange(end, end);
}

function onWordInput(event) {
  const input = event.currentTarget;
  const count = document.querySelector("#count");
  if (count) {
    count.textContent = String(input.value.length);
    count.classList.toggle("hot", input.value.length >= WORD_LIMIT - 8);
  }
  if (!fieldError) {
    return;
  }

  fieldError = false;
  input.setAttribute("aria-invalid", "false");
  input.closest(".word-row")?.classList.remove("invalid");
  const hint = document.querySelector(".hint");
  if (hint) {
    hint.classList.remove("error");
    hint.removeAttribute("role");
    hint.textContent = "Write a word, then continue.";
  }
}

function onWordKeydown(event) {
  const input = event.currentTarget;
  const atStart = input.selectionStart === 0 && input.selectionEnd === 0;
  if (event.key === "ArrowLeft" && atStart) {
    event.preventDefault();
    goBack();
  }
}

function bindSwipe(stage) {
  let startX = 0;
  let startY = 0;

  stage.addEventListener("touchstart", (event) => {
    const touch = event.changedTouches[0];
    startX = touch.clientX;
    startY = touch.clientY;
  }, { passive: true });

  stage.addEventListener("touchend", (event) => {
    const touch = event.changedTouches[0];
    const dx = touch.clientX - startX;
    const dy = touch.clientY - startY;
    if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy)) {
      return;
    }
    if (dx > 0) {
      goBack();
      return;
    }
    submitWord();
  }, { passive: true });
}

function readWord() {
  const input = document.querySelector("#word");
  return input ? cleanWord(input.value) : "";
}

function sameDayOrRestart() {
  const today = todayKey();
  if (state.cursorDate === today) {
    return true;
  }

  state.words = blankWords();
  state.cursor = 0;
  state.cursorDate = today;
  state.phase = "practice";
  fieldError = false;
  focusDate = null;
  saveState();
  render();
  return false;
}

function submitWord() {
  const form = document.querySelector("#word-form");
  if (!form) {
    return;
  }
  if (typeof form.requestSubmit === "function") {
    form.requestSubmit();
    return;
  }
  form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
}

function animateThen(run) {
  if (animating) {
    return;
  }

  run();
  const hero = document.querySelector(".hero-letter");
  if (!hero || prefersReducedMotion()) {
    render();
    return;
  }

  animating = true;
  const input = document.querySelector("#word");
  if (input) {
    input.disabled = true;
  }
  hero.classList.add("leave");
  window.setTimeout(() => {
    animating = false;
    render();
  }, 160);
}

function goNext(event) {
  event.preventDefault();
  if (animating || !sameDayOrRestart()) {
    return;
  }

  const word = readWord();
  if (!word) {
    fieldError = true;
    state.words[state.cursor] = "";
    saveState();
    render();
    return;
  }

  const index = state.cursor;
  const isLast = index >= LETTERS.length - 1;
  animateThen(() => {
    fieldError = false;
    state.words[index] = word;
    if (isLast) {
      const today = todayKey();
      const entry = { date: today, words: [...state.words] };
      const found = state.days.findIndex((day) => day.date === today);
      if (found >= 0) {
        state.days[found] = entry;
      } else {
        state.days.push(entry);
      }
      state.days.sort((a, b) => a.date.localeCompare(b.date));
      state.phase = "summary";
      focusDate = today;
      shouldCelebrate = true;
    } else {
      state.cursor = index + 1;
    }
    saveState();
  });
}

function goBack() {
  if (animating || !sameDayOrRestart() || state.cursor === 0) {
    return;
  }

  const draft = readWord();
  const index = state.cursor;
  animateThen(() => {
    fieldError = false;
    state.words[index] = draft;
    state.cursor = index - 1;
    saveState();
  });
}

function visit(index) {
  if (animating || !sameDayOrRestart() || !canVisit(index)) {
    return;
  }
  if (index === state.cursor) {
    focusWord();
    return;
  }

  const draft = readWord();
  const current = state.cursor;
  animateThen(() => {
    fieldError = false;
    state.words[current] = draft;
    state.cursor = index;
    saveState();
  });
}

function showSummary() {
  if (!todayEntry()) {
    return;
  }

  state.phase = "summary";
  state.cursorDate = todayKey();
  fieldError = false;
  focusDate = todayKey();
  clearArmed = false;
  saveState();
  render();
}

function showToday() {
  focusDate = todayKey();
  calendarMonth = todayKey().slice(0, 7);
  focusAfter = "list-title";
  render();
}

function editLetter(index) {
  const entry = todayEntry();
  if (!entry || index < 0 || index >= LETTERS.length) {
    return;
  }

  state.words = [...entry.words];
  state.cursor = index;
  state.phase = "practice";
  state.cursorDate = todayKey();
  fieldError = false;
  focusDate = null;
  clearArmed = false;
  saveState();
  render();
}

function practiceAgain() {
  state.phase = "practice";
  state.cursor = 0;
  state.cursorDate = todayKey();
  state.words = blankWords();
  fieldError = false;
  focusDate = null;
  clearArmed = false;
  saveState();
  render();
}

function openDay(date) {
  if (!isDayKey(date) || !entryFor(date)) {
    return;
  }

  focusDate = date;
  focusAfter = "list-title";
  clearArmed = false;
  render();
}

function changeMonth(delta) {
  const today = todayKey();
  const earliest = earliestMonth();
  const latest = today.slice(0, 7);
  const next = shiftMonth(calendarMonth || latest, delta);
  if (next < earliest || next > latest) {
    return;
  }

  calendarMonth = next;
  focusAfter = delta < 0 ? "prev-month" : "next-month";
  clearArmed = false;
  render();
}

function cycleIdea() {
  ideaShift += 1;
  const label = document.querySelector("#idea strong");
  if (!label) {
    return;
  }
  label.textContent = currentIdea();
  label.classList.remove("flip");
  void label.offsetWidth;
  label.classList.add("flip");
}

function clearDays(event) {
  event.stopPropagation();
  if (!clearArmed) {
    clearArmed = true;
    focusAfter = "clear";
    render();
    return;
  }

  state = emptyState();
  fieldError = false;
  clearArmed = false;
  focusDate = null;
  calendarMonth = todayKey().slice(0, 7);
  saveState();
  render();
}

async function copyList(event) {
  const entry = entryFor(activeDate()) || todayEntry();
  const button = event.currentTarget;
  if (!entry || !button) {
    return;
  }

  try {
    await writeClipboard(messageFor(entry));
    button.textContent = "Copied";
  } catch (error) {
    console.error("Could not copy the list", error);
    button.textContent = "Could not copy";
  }

  window.setTimeout(() => {
    if (button.isConnected) {
      button.textContent = "Copy list";
    }
  }, 1600);
}

function writeClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    return navigator.clipboard.writeText(text);
  }

  return new Promise((resolve, reject) => {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.left = "-9999px";
    document.body.appendChild(area);
    area.select();
    const copied = document.execCommand("copy");
    area.remove();
    if (copied) {
      resolve();
      return;
    }
    reject(new Error("Copy failed"));
  });
}

function celebrate() {
  const canvas = document.querySelector("#celebrate");
  if (!canvas || prefersReducedMotion()) {
    return;
  }

  const context = canvas.getContext("2d");
  if (!context) {
    return;
  }

  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const width = window.innerWidth;
  const height = window.innerHeight;
  canvas.width = Math.floor(width * ratio);
  canvas.height = Math.floor(height * ratio);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);

  const colors = ["#0f6e56", "#c4552a", "#c9a15b", "#1a1714", "#fffdf9"];
  const pieces = Array.from({ length: 54 }, (_, index) => ({
    x: width * 0.5 + (Math.random() - 0.5) * 48,
    y: height * 0.3,
    vx: (Math.random() - 0.5) * 9,
    vy: -Math.random() * 8 - 3,
    gravity: 0.16 + Math.random() * 0.08,
    size: 7 + Math.random() * 8,
    rot: Math.random() * Math.PI,
    spin: (Math.random() - 0.5) * 0.24,
    color: colors[index % colors.length],
    letter: index % 3 === 0 ? LETTERS[index % LETTERS.length] : "",
  }));

  cancelAnimationFrame(celebrateFrame);
  let last = performance.now();
  const started = last;

  const tick = (now) => {
    const dt = Math.min(32, now - last) / 16.67;
    last = now;
    context.clearRect(0, 0, width, height);

    pieces.forEach((piece) => {
      piece.vy += piece.gravity * dt;
      piece.x += piece.vx * dt;
      piece.y += piece.vy * dt;
      piece.rot += piece.spin * dt;
      context.save();
      context.translate(piece.x, piece.y);
      context.rotate(piece.rot);
      context.fillStyle = piece.color;
      if (piece.letter) {
        context.font = `700 ${piece.size + 6}px Georgia, serif`;
        context.fillText(piece.letter, 0, 0);
      } else {
        context.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size * 0.55);
      }
      context.restore();
    });

    if (now - started < 2400) {
      celebrateFrame = requestAnimationFrame(tick);
      return;
    }
    context.clearRect(0, 0, width, height);
  };

  celebrateFrame = requestAnimationFrame(tick);
}

function persistDraft() {
  if (animating || state.phase !== "practice") {
    return;
  }
  const input = document.querySelector("#word");
  if (!input || input.disabled) {
    return;
  }
  state.words[state.cursor] = cleanWord(input.value);
  saveState();
}

function watchKeyboard() {
  const viewport = window.visualViewport;
  if (!viewport) {
    return;
  }

  const update = () => {
    const overlap = window.innerHeight - viewport.height - viewport.offsetTop;
    document.documentElement.style.setProperty("--keyboard", `${Math.max(0, overlap)}px`);
  };

  viewport.addEventListener("resize", update);
  viewport.addEventListener("scroll", update);
  update();
}

document.addEventListener("click", (event) => {
  if (!clearArmed || event.target.closest("#clear")) {
    return;
  }
  clearArmed = false;
  const button = document.querySelector("#clear");
  if (button) {
    button.classList.remove("danger");
    button.textContent = "Clear saved days";
  }
});

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") {
    persistDraft();
  }
});
window.addEventListener("pagehide", persistDraft);

watchKeyboard();
render();
