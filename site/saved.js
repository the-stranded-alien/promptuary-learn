// The only file that touches this browser's storage. Everything it keeps is small text.
export const APP_VERSION = "0.1.1";
export const RELEASES = [
  { version: "0.1.1", date: "2026-12-23", notes: ["A link to the course now shows a picture when you share it"] },
  { version: "0.1", date: "2026-12-23", notes: ["A course on software engineering, from the first line of code to the design of large systems", "Drawings to step through, charts with sliders, and code with the output it really printed", "Paths for different goals, a practice quiz and flashcards", "Lessons you can keep for reading without a connection"] },
];
// Names are permanent: they hold people's progress.
export const KEYS = { read: "learn-read", theme: "learn-theme", contrast: "learn-contrast", backup: "learn-last-backup", reading: "learn-reading" };

export const get = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
export function set(key, value) {
  try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value); return true; } catch { return false; }
}

// How lessons are shown. The first choice of each is the default. The names are also in style.css as [data-…].
export const READING = {
  text: [["inter", "Inter"], ["grotesk", "Space Grotesk"], ["atkinson", "Atkinson Hyperlegible"], ["serif", "Source Serif"], ["lora", "Lora"], ["system", "Your device’s font"]],
  code: [["jetbrains", "JetBrains Mono"], ["fira", "Fira Code"], ["source", "Source Code Pro"]],
  size: [["normal", "Normal"], ["small", "Small"], ["large", "Large"], ["larger", "Largest"]],
  spacing: [["normal", "Normal"], ["tight", "Tight"], ["loose", "Loose"]],
};
export function readReading() {
  let saved = {};
  try { saved = JSON.parse(get(KEYS.reading) || "{}") || {}; } catch { /* damaged: use the defaults */ }
  return Object.fromEntries(Object.entries(READING).map(([k, choices]) => [k, choices.some(([id]) => id === saved[k]) ? saved[k] : choices[0][0]]));
}

export function readLessons() {
  try { const list = JSON.parse(get(KEYS.read) || "[]"); return new Set(Array.isArray(list) ? list.filter((id) => typeof id === "string") : []); } catch { return new Set(); }
}
export function saveLessons(lessons) {
  const saved = set(KEYS.read, JSON.stringify([...lessons]));
  dispatchEvent(new Event("progress"));
  return saved;
}

export const makeBackup = () => JSON.stringify({
  app: "promptuary-learn", version: 1, appVersion: APP_VERSION, createdAt: new Date().toISOString(), counts: { lessons: readLessons().size },
  lessons: [...readLessons()], settings: { theme: get(KEYS.theme), contrast: get(KEYS.contrast), reading: readReading() },
}, null, 1);

/** Checks a backup before anything changes. Throws an Error with words for the reader. */
export function openBackup(text) {
  let data;
  try { data = JSON.parse(text); } catch { throw new Error("This file isn’t a backup. Choose a file named promptuary-learn-backup."); }
  if (data?.app !== "promptuary-learn") throw new Error("This isn’t a backup from Learn.");
  if (!(data.version <= 1)) throw new Error("This backup is from a newer version of Learn. Reload the page and try again.");
  if (!Array.isArray(data.lessons)) throw new Error("This backup is damaged: the list of lessons is missing.");
  return { lessons: data.lessons.filter((id) => typeof id === "string" && /^[a-z0-9-]{1,60}$/.test(id)), createdAt: data.createdAt };
}
