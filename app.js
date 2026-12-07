const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const STORAGE_KEY = "abcd-daily-words";
const WORD_LIMIT = 40;
// 10-digit Indian mobile, so the wa.me link uses country code 91.
const WHATSAPP_PHONE = "919510750708";
const WHATSAPP_DISPLAY = "9510750708";

const app = document.querySelector("#app");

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

function formatDay(key) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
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

function whatsAppHref(words) {
  const lines = [formatDay(todayKey()), "", ...wordLines(words)];
  const text = encodeURIComponent(lines.join("\n"));
  return `https://wa.me/${WHATSAPP_PHONE}?text=${text}`;
}

function render() {
  if (!app) {
    throw new Error("Missing #app");
  }

  const savedToday = todayEntry();
  const showSummary = state.phase === "summary" && savedToday;
  app.innerHTML = showSummary ? renderSummary(savedToday) : renderPractice();
  bind();
}

function renderPractice() {
  const today = todayKey();
  const letter = LETTERS[state.cursor];
  const position = state.cursor + 1;
  const streak = streakLabel(streakCount(today));
  const isLast = state.cursor === LETTERS.length - 1;
  const rail = LETTERS.map((item, index) => {
    const className = index === state.cursor
      ? "now"
      : state.words[index]
        ? "done"
        : "";
    return `<span class="${className}">${item}</span>`;
  }).join("");
  const hint = fieldError ? "Write a word for this letter." : "Write a word.";
  const hintClass = fieldError ? "hint error" : "hint";

  return `
    <header class="top">
      <p class="brand">ABCD</p>
      <h1 class="sr-only">Word for ${letter}</h1>
      <p class="count">${letter} · ${position} of ${LETTERS.length}</p>
      ${streak ? `<p class="streak">${streak}</p>` : ""}
    </header>
    <div class="rail" aria-hidden="true">${rail}</div>
    ${saveWarning()}
    <form class="writer" id="word-form">
      <label class="word-row">
        <span class="word-letter">${letter} -</span>
        <input
          id="word"
          name="word-${letter}"
          type="text"
          inputmode="text"
          enterkeyhint="${isLast ? "done" : "next"}"
          autocomplete="off"
          autocapitalize="words"
          maxlength="${WORD_LIMIT}"
          aria-label="Word for ${letter}"
          aria-invalid="${fieldError ? "true" : "false"}"
          value="${escapeHtml(state.words[state.cursor])}"
        />
      </label>
      <p class="${hintClass}">${hint}</p>
      <div class="actions">
        ${state.cursor > 0 ? backButton() : ""}
        <button type="submit" class="primary" id="next">
          ${isLast ? "See A to Z" : "Next"}
        </button>
        ${todayEntry() ? summaryLink() : ""}
      </div>
    </form>
  `;
}

function renderSummary(entry) {
  const today = todayKey();
  const streak = streakLabel(streakCount(today));
  const lines = wordLines(entry.words).map((line) => {
    const [letter, ...rest] = line.split(" - ");
    return `
      <li>
        <span class="mark">${letter} -</span>
        <span class="written">${escapeHtml(rest.join(" - "))}</span>
      </li>
    `;
  }).join("");
  const dayCount = state.days.length;
  const dayWord = dayCount === 1 ? "day" : "days";
  const history = [...state.days].reverse().map((day) => {
    const className = day.date === today ? "today" : "";
    return `<li class="${className}">${formatDay(day.date)}</li>`;
  }).join("");

  return `
    <header class="top">
      <p class="brand">ABCD</p>
      <p class="eyebrow">Today</p>
      <h1>A to Z</h1>
      <p class="count">${formatDay(today)}</p>
      ${streak ? `<p class="streak">${streak}</p>` : ""}
    </header>
    ${saveWarning()}
    <footer class="actions stack">
      <a class="primary send" href="${whatsAppHref(entry.words)}" rel="noopener noreferrer">
        Send on WhatsApp
      </a>
      <p class="send-to">To ${WHATSAPP_DISPLAY}</p>
      <button type="button" class="ghost" id="again">Practice again</button>
    </footer>
    <ol class="word-list" aria-label="A to Z combined">${lines}</ol>
    <section class="history">
      <h2>${dayCount} ${dayWord} practiced</h2>
      <ul class="days">${history}</ul>
      <button type="button" class="text" id="clear">Clear saved days</button>
    </section>
  `;
}

function backButton() {
  return '<button type="button" class="ghost" id="back">Back</button>';
}

function summaryLink() {
  return '<button type="button" class="text" id="summary">Today’s A to Z</button>';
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
  const back = document.querySelector("#back");
  const again = document.querySelector("#again");
  const clear = document.querySelector("#clear");
  const summary = document.querySelector("#summary");
  const input = document.querySelector("#word");

  if (form) {
    form.addEventListener("submit", goNext);
  }
  if (back) {
    back.addEventListener("click", goBack);
  }
  if (again) {
    again.addEventListener("click", practiceAgain);
  }
  if (clear) {
    clear.addEventListener("click", clearDays);
  }
  if (summary) {
    summary.addEventListener("click", showSummary);
  }
  if (input) {
    input.addEventListener("input", clearFieldError);
    input.focus({ preventScroll: true });
    const end = input.value.length;
    input.setSelectionRange(end, end);
  }
}

function clearFieldError() {
  if (!fieldError) {
    return;
  }

  fieldError = false;
  const input = document.querySelector("#word");
  const hint = document.querySelector(".hint");
  if (input) {
    input.setAttribute("aria-invalid", "false");
  }
  if (hint) {
    hint.classList.remove("error");
    hint.textContent = "Write a word.";
  }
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
  saveState();
  render();
  return false;
}

function goNext(event) {
  event.preventDefault();
  if (!sameDayOrRestart()) {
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

  fieldError = false;
  state.words[state.cursor] = word;

  if (state.cursor >= LETTERS.length - 1) {
    const today = todayKey();
    const entry = { date: today, words: [...state.words] };
    const index = state.days.findIndex((day) => day.date === today);
    if (index >= 0) {
      state.days[index] = entry;
    } else {
      state.days.push(entry);
    }
    state.days.sort((a, b) => a.date.localeCompare(b.date));
    state.phase = "summary";
    saveState();
    render();
    return;
  }

  state.cursor += 1;
  saveState();
  render();
}

function goBack() {
  if (!sameDayOrRestart() || state.cursor === 0) {
    return;
  }

  fieldError = false;
  state.words[state.cursor] = readWord();
  state.cursor -= 1;
  saveState();
  render();
}

function showSummary() {
  if (!todayEntry()) {
    return;
  }

  state.phase = "summary";
  state.cursorDate = todayKey();
  fieldError = false;
  saveState();
  render();
}

function practiceAgain() {
  state.phase = "practice";
  state.cursor = 0;
  state.cursorDate = todayKey();
  state.words = blankWords();
  fieldError = false;
  saveState();
  render();
}

function clearDays() {
  const confirmed = window.confirm(
    "Clear every saved practice day on this phone?"
  );
  if (!confirmed) {
    return;
  }

  state = emptyState();
  fieldError = false;
  saveState();
  render();
}

function watchKeyboard() {
  const viewport = window.visualViewport;
  if (!viewport) {
    return;
  }

  const update = () => {
    const overlap = window.innerHeight - viewport.height - viewport.offsetTop;
    const hidden = Math.max(0, overlap);
    document.documentElement.style.setProperty("--keyboard", `${hidden}px`);
  };

  viewport.addEventListener("resize", update);
  viewport.addEventListener("scroll", update);
  update();
}

watchKeyboard();
render();
