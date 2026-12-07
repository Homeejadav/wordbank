const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const STORAGE_KEY = "abcd-daily-words";
const THEME_KEY = "abcd-daily-theme";
const WORD_LIMIT = 40;
const NAME_LIMIT = 24;
const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];
const WORDS_URL = "words.json";
const THEME_MODES = ["system", "light", "dark"];
const THEME_SCHEMES = ["teal", "ocean", "forest", "slate"];
const MODE_LABELS = {
  system: "Auto",
  light: "Light",
  dark: "Dark",
};
const TENSE_PATTERNS = [
  // Verbs: keep base form after to / will / need
  { pos: "v", tense: "Present", text: "I try to {w} every day at work." },
  { pos: "v", tense: "Present", text: "I need to {w} before I decide." },
  { pos: "v", tense: "Present", text: "In tough talks, I try to {w}." },
  { pos: "v", tense: "Present", text: "Good HR work means I {w} with care." },
  { pos: "v", tense: "Present", text: "When I listen well, I can {w} better." },
  { pos: "v", tense: "Past", text: "Yesterday I had to {w} in a hard talk." },
  { pos: "v", tense: "Past", text: "Last week I chose to {w} with my team." },
  { pos: "v", tense: "Past", text: "In my last job I learned to {w}." },
  { pos: "v", tense: "Present / Past", text: "I have tried to {w} in many interviews." },
  { pos: "v", tense: "Present / Past", text: "We have learned to {w} under pressure." },
  { pos: "v", tense: "Future", text: "Tomorrow I will {w} in the meeting." },
  { pos: "v", tense: "Future", text: "Next week I will {w} before the interview." },
  { pos: "v", tense: "Present / Future", text: "I am going to {w} with new joiners." },
  { pos: "v", tense: "Past / Present", text: "I would {w} rather than rush." },

  // Nouns: talk about / focus on / value
  { pos: "n", tense: "Present", text: "I focus on {w} every day at work." },
  { pos: "n", tense: "Present", text: "Good HR work needs {w}." },
  { pos: "n", tense: "Present", text: "I talk about {w} in tough meetings." },
  { pos: "n", tense: "Present", text: "{W} helps me do fair hiring." },
  { pos: "n", tense: "Present", text: "My team values {w}." },
  { pos: "n", tense: "Present", text: "I am learning about {w} from real cases." },
  { pos: "n", tense: "Past", text: "Yesterday I talked about {w} in a hard talk." },
  { pos: "n", tense: "Past", text: "Last week I focused on {w} with my team." },
  { pos: "n", tense: "Past", text: "I used {w} during the last review." },
  { pos: "n", tense: "Present / Past", text: "I have used {w} in many interviews." },
  { pos: "n", tense: "Present / Past", text: "We have improved with {w}." },
  { pos: "n", tense: "Future", text: "I will talk about {w} in tomorrow's meeting." },
  { pos: "n", tense: "Future", text: "Next week I will focus on {w}." },
  { pos: "n", tense: "Present / Future", text: "I am going to bring up {w} in every talk." },
  { pos: "n", tense: "Past / Present", text: "I would choose {w} over rushing." },

  // Adjectives: be / stay / remain
  { pos: "a", tense: "Present", text: "I try to be {w} in every tough meeting." },
  { pos: "a", tense: "Present", text: "Being {w} helps me do fair hiring." },
  { pos: "a", tense: "Present", text: "Good HR people try to be {w}." },
  { pos: "a", tense: "Present", text: "I stay {w} when I listen." },
  { pos: "a", tense: "Present", text: "My team tries to stay {w} under pressure." },
  { pos: "a", tense: "Past", text: "Yesterday I stayed {w} in a hard talk." },
  { pos: "a", tense: "Past", text: "Last week I tried to be {w} with my team." },
  { pos: "a", tense: "Past", text: "In my last job I learned to stay {w}." },
  { pos: "a", tense: "Present / Past", text: "I have tried to be {w} in many interviews." },
  { pos: "a", tense: "Present / Past", text: "We have stayed {w} through tough days." },
  { pos: "a", tense: "Future", text: "Tomorrow I will stay {w} in the meeting." },
  { pos: "a", tense: "Future", text: "Next week I will try to be {w}." },
  { pos: "a", tense: "Present / Future", text: "I am going to stay {w} with new joiners." },
  { pos: "a", tense: "Past / Present", text: "I would rather stay {w} than rush." },
];

const app = document.querySelector("#app");

let focusDate = null;
let calendarMonth = "";
let clearArmed = false;
let animating = false;
let shouldCelebrate = false;
let focusAfter = null;
let celebrateFrame = 0;
let wordBank = null;
let tipByLetter = {};
let nameError = false;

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

function firstLetterOf(value) {
  const match = String(value).match(/[A-Za-z]/);
  return match ? match[0].toUpperCase() : "";
}

function wordStartsWithLetter(value, letter) {
  const first = firstLetterOf(value);
  return Boolean(first) && first === String(letter).toUpperCase();
}

function practiceHint(letter, draft = "") {
  const clean = cleanWord(draft);
  if (!clean) {
    return fieldError ? "Write a word for this letter." : "Write a word, then continue.";
  }
  if (!wordStartsWithLetter(clean, letter)) {
    return `Start with the letter ${letter}.`;
  }
  return "Write a word, then continue.";
}

function cleanName(value) {
  return String(value).replace(/\s+/g, " ").trim().slice(0, NAME_LIMIT);
}

function timeGreeting(date = new Date()) {
  const hour = date.getHours();
  if (hour < 12) {
    return "Good morning!!";
  }
  if (hour < 17) {
    return "Good noon!!";
  }
  return "Good evening!!";
}

function greetingLine(name = state.name) {
  const safe = cleanName(name);
  if (!safe) {
    return "";
  }
  return `Hi ${safe}, ${timeGreeting()}`;
}

const CHEERS = [
  "One word at a time. You are getting interview-ready.",
  "Small practice today. Big confidence tomorrow.",
  "Speak simple. Speak clear. You can do this.",
  "Every letter makes your English stronger.",
  "Nice work showing up. Keep going.",
  "You are building a useful word habit.",
  "Stay calm and finish A to Z. You got this.",
  "Clear words help in every HR talk.",
  "Today’s list will make you proud.",
  "Keep going. Your future self will thank you.",
  "Simple English. Strong first impression.",
  "You already started. That is the hard part.",
];

function cheerLine(seed = `${todayKey()}-${state.cursor}`) {
  let hash = 0;
  for (const char of String(seed)) {
    hash = (hash * 33 + char.charCodeAt(0)) % 997;
  }
  return CHEERS[hash % CHEERS.length];
}

function renderCheer(extraClass = "") {
  const name = cleanName(state.name);
  const cheer = cheerLine();
  const wave = name ? `Let’s go, ${name}!` : "Let’s go!";
  return `
    <aside class="cheer ${extraClass}" aria-live="polite">
      <p class="cheer-wave">${escapeHtml(wave)}</p>
      <p class="cheer-line">${escapeHtml(cheer)}</p>
    </aside>
  `;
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
    name: "",
    days: [],
    words: blankWords(),
    cursor: 0,
    cursorDate: todayKey(),
    phase: "name",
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
    const name = cleanName(data.name || "");

    if (!name) {
      return {
        ...emptyState(),
        days,
      };
    }

    if (data.cursorDate !== today) {
      return {
        name,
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
      name,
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

function loadThemePrefs() {
  try {
    const raw = localStorage.getItem(THEME_KEY);
    if (!raw) {
      return { mode: "system", scheme: "teal" };
    }
    const data = JSON.parse(raw);
    const mode = THEME_MODES.includes(data.mode) ? data.mode : "system";
    const scheme = THEME_SCHEMES.includes(data.scheme) ? data.scheme : "teal";
    return { mode, scheme };
  } catch (error) {
    console.error("Could not read theme", error);
    return { mode: "system", scheme: "teal" };
  }
}

let themePrefs = loadThemePrefs();

function saveThemePrefs() {
  try {
    localStorage.setItem(THEME_KEY, JSON.stringify(themePrefs));
  } catch (error) {
    console.error("Could not save theme", error);
  }
}

function systemTheme() {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function resolvedTheme(mode = themePrefs.mode) {
  return mode === "light" || mode === "dark" ? mode : systemTheme();
}

function applyTheme() {
  const theme = resolvedTheme();
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.dataset.scheme = themePrefs.scheme;
  root.dataset.mode = themePrefs.mode;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    const bg = getComputedStyle(root).getPropertyValue("--bg").trim();
    meta.content = bg || (theme === "dark" ? "#0f161c" : "#e8eef4");
  }
}

function cycleThemeMode() {
  const index = THEME_MODES.indexOf(themePrefs.mode);
  themePrefs = {
    ...themePrefs,
    mode: THEME_MODES[(index + 1) % THEME_MODES.length],
  };
  saveThemePrefs();
  applyTheme();
  render();
}

function cycleThemeScheme() {
  const index = THEME_SCHEMES.indexOf(themePrefs.scheme);
  themePrefs = {
    ...themePrefs,
    scheme: THEME_SCHEMES[(index + 1) % THEME_SCHEMES.length],
  };
  saveThemePrefs();
  applyTheme();
  render();
}

function renderThemeControls() {
  const modeLabel = MODE_LABELS[themePrefs.mode] || "Auto";
  return `
    <div class="theme-tools">
      <button
        type="button"
        class="theme-btn scheme-btn"
        id="scheme-cycle"
        aria-label="Color scheme ${themePrefs.scheme}"
        title="Color: ${themePrefs.scheme}"
      >
        <span class="scheme-dot" aria-hidden="true"></span>
      </button>
      <button
        type="button"
        class="theme-btn"
        id="mode-cycle"
        aria-label="Theme mode ${modeLabel}"
        title="Theme: ${modeLabel}"
      >${modeLabel}</button>
    </div>
  `;
}

function renderHelloRow() {
  return `
    <div class="hello-row">
      <p class="hello">${escapeHtml(greetingLine())}</p>
      ${renderThemeControls()}
    </div>
  `;
}

applyTheme();
window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
  if (themePrefs.mode === "system") {
    applyTheme();
  }
});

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

function wordLines(words) {
  return LETTERS.map((letter, index) => `${letter} - ${words[index]}`);
}

function messageFor(entry) {
  return [formatDay(entry.date), "", ...wordLines(entry.words)].join("\n");
}

function whatsAppHref(entry) {
  return `https://wa.me/?text=${encodeURIComponent(messageFor(entry))}`;
}

function activeDate() {
  const today = todayKey();
  if (focusDate && entryFor(focusDate)) {
    return focusDate;
  }
  return today;
}

function bankFor(letter) {
  if (!wordBank || typeof wordBank !== "object") {
    return [];
  }
  const list = wordBank[letter];
  return Array.isArray(list) ? list : [];
}

function fillTipPattern(pattern, word) {
  const clean = cleanWord(word);
  const lower = clean.toLowerCase();
  const titled = lower ? lower[0].toUpperCase() + lower.slice(1) : "";
  return pattern
    .replaceAll("{w}", lower)
    .replaceAll("{W}", titled);
}

function wordPos(item) {
  const pos = String(item?.pos || "").toLowerCase();
  return pos === "v" || pos === "a" || pos === "n" ? pos : "n";
}

function patternsFor(pos) {
  const matched = TENSE_PATTERNS.filter((pattern) => pattern.pos === pos);
  return matched.length ? matched : TENSE_PATTERNS.filter((pattern) => pattern.pos === "n");
}

function makeTipLine(word, pos = "n", avoidSentence = "") {
  const pool = patternsFor(pos);
  const options = pool
    .map((pattern) => ({
      tense: pattern.tense,
      sentence: fillTipPattern(pattern.text, word),
    }))
    .filter((item) => item.sentence && item.sentence !== avoidSentence);

  if (!options.length) {
    const fallback = pool[0] || TENSE_PATTERNS[0];
    return {
      tense: fallback.tense,
      sentence: fillTipPattern(fallback.text, word),
    };
  }

  return options[Math.floor(Math.random() * options.length)];
}

function pickTip(letter, avoidWord = "", avoidSentence = "") {
  const list = bankFor(letter).filter((item) => item && cleanWord(item.word));
  if (!list.length) {
    return null;
  }

  const choices = list.length > 1
    ? list.filter((item) => cleanWord(item.word).toLowerCase() !== avoidWord.toLowerCase())
    : list;
  const pick = choices[Math.floor(Math.random() * choices.length)];
  const word = cleanWord(pick.word);
  const pos = wordPos(pick);
  const line = makeTipLine(word, pos, avoidSentence);
  return {
    word,
    pos,
    en: String(pick.en || "").trim(),
    gu: String(pick.gu || "").trim(),
    tense: line.tense,
    sentence: line.sentence,
  };
}

function currentTip() {
  const letter = LETTERS[state.cursor];
  if (!tipByLetter[letter]) {
    tipByLetter[letter] = pickTip(letter);
  }
  return tipByLetter[letter];
}

function meaningHtml(tip) {
  const gu = String(tip?.gu || "").trim();
  const en = String(tip?.en || "").trim();
  if (!gu && !en) {
    return "";
  }

  return `
    <span class="tip-meaning">
      ${gu ? `<span class="tip-gu">${escapeHtml(gu)}</span>` : ""}
      ${en ? `<span class="tip-en">${escapeHtml(en)}</span>` : ""}
    </span>
  `;
}

function paintTip(tip) {
  const root = document.querySelector("#tip");
  if (!root || !tip) {
    return false;
  }

  const tense = root.querySelector(".tip-tense");
  const word = root.querySelector(".tip-word");
  const meaning = root.querySelector(".tip-meaning");
  const sentence = root.querySelector(".tip-sentence");
  if (tense) {
    tense.textContent = tip.tense;
  }
  if (word) {
    word.textContent = tip.word;
  }
  if (meaning) {
    const gu = String(tip.gu || "").trim();
    const en = String(tip.en || "").trim();
    meaning.innerHTML = `
      ${gu ? `<span class="tip-gu"></span>` : ""}
      ${en ? `<span class="tip-en"></span>` : ""}
    `;
    const guNode = meaning.querySelector(".tip-gu");
    const enNode = meaning.querySelector(".tip-en");
    if (guNode) {
      guNode.textContent = gu;
    }
    if (enNode) {
      enNode.textContent = en;
    }
    meaning.hidden = !gu && !en;
  }
  if (sentence) {
    sentence.textContent = tip.sentence;
  }
  root.hidden = false;
  root.classList.remove("flip");
  void root.offsetWidth;
  root.classList.add("flip");
  return true;
}

function refreshTip() {
  const letter = LETTERS[state.cursor];
  const current = tipByLetter[letter];
  tipByLetter[letter] = pickTip(
    letter,
    current?.word || "",
    current?.sentence || ""
  ) || (
    current?.word
      ? {
        word: current.word,
        pos: current.pos || "n",
        en: current.en || "",
        gu: current.gu || "",
        ...makeTipLine(current.word, current.pos || "n", current.sentence || ""),
      }
      : null
  );

  if (!paintTip(tipByLetter[letter])) {
    render();
  }
}

function useTip() {
  const tip = currentTip();
  const input = document.querySelector("#word");
  if (!tip || !input) {
    return;
  }

  input.value = tip.word.slice(0, WORD_LIMIT);
  input.dispatchEvent(new Event("input", { bubbles: true }));
  fieldError = false;
  focusWord();
}

function renderTip() {
  if (!wordBank) {
    return `
      <aside class="tip tip-loading" id="tip" aria-live="polite">
        <p class="tip-label">Suggestion</p>
        <p class="tip-sentence">Loading a simple HR word…</p>
      </aside>
    `;
  }

  const tip = currentTip();
  if (!tip) {
    return `
      <aside class="tip tip-empty" id="tip">
        <p class="tip-label">Suggestion</p>
        <p class="tip-sentence">Write any simple word for this letter.</p>
      </aside>
    `;
  }

  return `
    <aside class="tip" id="tip" aria-live="polite">
      <div class="tip-top">
        <p class="tip-label">Try this word</p>
        <span class="tip-tense">${escapeHtml(tip.tense)}</span>
      </div>
      <div class="tip-word-row">
        <p class="tip-word">${escapeHtml(tip.word)}</p>
        ${meaningHtml(tip)}
      </div>
      <p class="tip-sentence">${escapeHtml(tip.sentence)}</p>
      <div class="tip-actions">
        <button type="button" class="tip-use" id="use-tip">Use word</button>
        <button type="button" class="tip-next" id="next-tip">Another</button>
      </div>
    </aside>
  `;
}

function loadWordBank() {
  if (window.ABCD_WORDS && typeof window.ABCD_WORDS === "object") {
    wordBank = window.ABCD_WORDS;
    return Promise.resolve(wordBank);
  }

  return fetch(WORDS_URL, { cache: "no-cache" })
    .then((response) => {
      if (!response.ok) {
        throw new Error(`Could not load ${WORDS_URL}`);
      }
      return response.json();
    })
    .then((data) => {
      wordBank = data && typeof data === "object" ? data : {};
      return wordBank;
    })
    .catch((error) => {
      console.error("Could not load word suggestions", error);
      wordBank = {};
      return wordBank;
    });
}

function earliestMonth() {
  if (!state.days.length) {
    return todayKey().slice(0, 7);
  }
  return state.days[0].date.slice(0, 7);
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
  const needsName = !cleanName(state.name);
  const showSummary = !needsName && state.phase === "summary" && savedToday;
  const arrive = shouldCelebrate;
  shouldCelebrate = false;

  if (!calendarMonth) {
    calendarMonth = today.slice(0, 7);
  }
  const latestMonth = today.slice(0, 7);
  if (calendarMonth > latestMonth) {
    calendarMonth = latestMonth;
  }

  if (needsName) {
    app.innerHTML = renderName();
    document.title = "Word Bank";
    document.body.dataset.screen = "name";
    bind();
    focusAfter = focusAfter || "user-name";
    const nextFocus = focusAfter;
    focusAfter = null;
    document.getElementById(nextFocus)?.focus();
    return;
  }

  app.innerHTML = showSummary
    ? renderSummary(savedToday, arrive)
    : renderPractice();
  document.title = "Word Bank";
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

function renderName() {
  const hint = nameError ? "Please enter your name." : "Ready when you are.";
  const hintClass = nameError ? "hint error" : "hint";

  return `
    <header class="top">
      <div class="brand-row">
        <p class="brand">Word Bank</p>
        ${renderThemeControls()}
      </div>
      <p class="eyebrow">Welcome</p>
      <h1>Enter your name</h1>
    </header>
    <aside class="cheer cheer-welcome" aria-live="polite">
      <p class="cheer-wave">Your daily A to Z starts here.</p>
      <p class="cheer-line">
        Practice simple HR words, build confidence, and finish with a list you can share.
      </p>
    </aside>
    ${saveWarning()}
    <form class="writer name-form" id="name-form">
      <label class="word-row${nameError ? " invalid" : ""}">
        <span class="word-letter" aria-hidden="true">Aa</span>
        <input
          id="user-name"
          name="user-name"
          type="text"
          inputmode="text"
          enterkeyhint="done"
          autocomplete="given-name"
          autocapitalize="words"
          maxlength="${NAME_LIMIT}"
          placeholder="Your name"
          aria-label="Your name"
          aria-invalid="${nameError ? "true" : "false"}"
          value="${escapeHtml(state.name || "")}"
        />
      </label>
      <p class="${hintClass}" ${nameError ? 'role="alert"' : ""}>${hint}</p>
      <div class="actions">
        <button type="submit" class="primary" id="save-name">Start practicing</button>
      </div>
    </form>
  `;
}

function renderPractice() {
  const today = todayKey();
  const letter = LETTERS[state.cursor];
  const position = state.cursor + 1;
  const isLast = state.cursor === LETTERS.length - 1;
  const progress = Math.round((position / LETTERS.length) * 100);
  const draft = state.words[state.cursor];
  const letterMismatch = Boolean(cleanWord(draft)) && !wordStartsWithLetter(draft, letter);
  const showError = fieldError || letterMismatch;
  const hint = practiceHint(letter, draft);
  const hintClass = showError ? "hint error" : "hint";
  const nextLabel = isLast ? "Finish A to Z" : "Next";

  return `
    <header class="top">
      <div class="brand-row">
        <p class="brand">Word Bank</p>
        <p class="date">${formatDay(today)}</p>
      </div>
      ${renderHelloRow()}
    </header>
    ${renderCheer()}
    <div class="stage" id="stage">
      <div class="hero-row">
        <h1 class="hero-letter" translate="no">${letter}</h1>
        <div class="hero-meta">
          <p class="kicker">Letter ${letter}</p>
          <p class="progress-count">${position} of ${LETTERS.length}</p>
        </div>
      </div>
      <div
        class="progress"
        role="progressbar"
        aria-valuemin="1"
        aria-valuemax="${LETTERS.length}"
        aria-valuenow="${position}"
        aria-label="Progress through A to Z"
      >
        <span class="progress-fill" style="width:${progress}%"></span>
      </div>
    </div>
    ${saveWarning()}
    ${renderTip()}
    <form class="writer" id="word-form">
      <label class="word-row${showError ? " invalid" : ""}">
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
          aria-invalid="${showError ? "true" : "false"}"
          value="${escapeHtml(draft)}"
        />
        <span class="count-num${draft.length >= WORD_LIMIT - 8 ? " hot" : ""}" id="count">${draft.length}</span>
      </label>
      <p class="${hintClass}" ${showError ? 'role="alert"' : ""}>${hint}</p>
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

function renderSummary(savedToday, arrive) {
  const today = todayKey();
  const selected = activeDate();
  const entry = entryFor(selected) || savedToday;
  const viewingToday = entry.date === today;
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
        <p class="brand">Word Bank</p>
        <p class="date">${formatDay(today)}</p>
      </div>
      ${renderHelloRow()}
      <h1>A to Z</h1>
    </header>
    <aside class="cheer cheer-done" aria-live="polite">
      <p class="cheer-wave">You finished A to Z!!</p>
      <p class="cheer-line">
        Nice work${cleanName(state.name) ? `, ${escapeHtml(cleanName(state.name))}` : ""}.
        Share your list or practice again anytime.
      </p>
    </aside>
    ${saveWarning()}
    <div class="actions">
      <a class="primary send" id="send" href="${whatsAppHref(entry)}" rel="noopener noreferrer">
        ${sendIcon()} Send on WhatsApp
      </a>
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
  const nameForm = document.querySelector("#name-form");
  const input = document.querySelector("#word");
  const nameInput = document.querySelector("#user-name");
  const stage = document.querySelector("#stage");

  form?.addEventListener("submit", goNext);
  nameForm?.addEventListener("submit", saveName);
  document.querySelector("#back")?.addEventListener("click", goBack);
  document.querySelector("#again")?.addEventListener("click", practiceAgain);
  document.querySelector("#clear")?.addEventListener("click", clearDays);
  document.querySelector("#summary")?.addEventListener("click", showSummary);
  document.querySelector("#copy")?.addEventListener("click", copyList);
  document.querySelector("#back-today")?.addEventListener("click", showToday);
  document.querySelector("#prev-month")?.addEventListener("click", () => changeMonth(-1));
  document.querySelector("#next-month")?.addEventListener("click", () => changeMonth(1));
  document.querySelector("#use-tip")?.addEventListener("click", useTip);
  document.querySelector("#next-tip")?.addEventListener("click", refreshTip);
  document.querySelector("#mode-cycle")?.addEventListener("click", cycleThemeMode);
  document.querySelector("#scheme-cycle")?.addEventListener("click", cycleThemeScheme);
  nameInput?.addEventListener("input", () => {
    if (!nameError) {
      return;
    }
    nameError = false;
    nameInput.setAttribute("aria-invalid", "false");
    nameInput.closest(".word-row")?.classList.remove("invalid");
    const hint = document.querySelector(".hint");
    if (hint) {
      hint.classList.remove("error");
      hint.removeAttribute("role");
      hint.textContent = "We will greet you each day.";
    }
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

function paintWordFeedback(input) {
  const letter = LETTERS[state.cursor];
  const value = input.value;
  const clean = cleanWord(value);
  const mismatch = Boolean(clean) && !wordStartsWithLetter(clean, letter);
  const emptyError = fieldError && !clean;
  const showError = mismatch || emptyError;
  const message = practiceHint(letter, value);

  if (mismatch) {
    fieldError = true;
  } else if (clean) {
    fieldError = false;
  }

  input.setAttribute("aria-invalid", showError ? "true" : "false");
  input.closest(".word-row")?.classList.toggle("invalid", showError);

  const hint = document.querySelector(".hint");
  if (!hint) {
    return;
  }

  hint.textContent = message;
  hint.classList.toggle("error", showError);
  if (showError) {
    hint.setAttribute("role", "alert");
  } else {
    hint.removeAttribute("role");
  }
}

function onWordInput(event) {
  const input = event.currentTarget;
  const count = document.querySelector("#count");
  if (count) {
    count.textContent = String(input.value.length);
    count.classList.toggle("hot", input.value.length >= WORD_LIMIT - 8);
  }
  paintWordFeedback(input);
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

function saveName(event) {
  event.preventDefault();
  const input = document.querySelector("#user-name");
  const name = input ? cleanName(input.value) : "";
  if (!name) {
    nameError = true;
    render();
    return;
  }

  nameError = false;
  state.name = name;
  state.phase = "practice";
  state.cursorDate = todayKey();
  saveState();
  tipByLetter = {};
  render();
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

  const letter = LETTERS[state.cursor];
  const word = readWord();
  if (!word) {
    fieldError = true;
    state.words[state.cursor] = "";
    saveState();
    render();
    return;
  }

  if (!wordStartsWithLetter(word, letter)) {
    fieldError = true;
    state.words[state.cursor] = word;
    saveState();
    render();
    focusWord();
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
  tipByLetter = {};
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

function clearDays(event) {
  event.stopPropagation();
  if (!clearArmed) {
    clearArmed = true;
    focusAfter = "clear";
    render();
    return;
  }

  const keptName = cleanName(state.name);
  state = emptyState();
  state.name = keptName;
  state.phase = keptName ? "practice" : "name";
  fieldError = false;
  nameError = false;
  clearArmed = false;
  focusDate = null;
  tipByLetter = {};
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
    const hidden = Math.max(0, overlap);
    document.documentElement.style.setProperty("--keyboard", `${hidden}px`);
    document.body.dataset.keyboard = hidden > 120 ? "open" : "closed";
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

wordBank = window.ABCD_WORDS && typeof window.ABCD_WORDS === "object"
  ? window.ABCD_WORDS
  : null;

loadWordBank().then(() => {
  tipByLetter = {};
  render();
});

render();
