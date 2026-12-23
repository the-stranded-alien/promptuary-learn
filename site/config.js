// What is special about this course. Everything in kit/ is shared and copied from ../learn-kit: never edit it here.
export const APP_VERSION = "0.9";
export const RELEASES = [
  { version: "0.9", date: "2026-12-24", notes: ["Questions you miss and words you see come back after 1, 3, 7, 16 and 35 days", "Go deeper: lessons now lead to related lessons in the other courses", "Your library shows what to repeat today"] },
  { version: "0.8", date: "2026-12-24", notes: ["Pick a goal on the first page, and see how far you are on each path", "Continue takes you back to the place where you stopped reading", "Search also finds settings, actions and help, and marks the words it found", "Choose lessons by level, length and what you have done"] },
  { version: "0.7", date: "2026-12-24", notes: ["New buttons on every lesson: listen, pause, share and change the font", "In some browsers, summarise or translate a lesson on your own device", "A thin line shows how far you have read, and every lesson has a link to report a mistake"] },
  { version: "0.6", date: "2026-12-24", notes: ["Every lesson has its own address, so you can share it and find it by searching", "Old links still open the right lesson, and Back returns to where you were reading", "Lessons can be read without a connection, and also without JavaScript"] },
  { version: "0.5", date: "2026-12-24", notes: ["Your library: where you stopped, what you saved and what you have done", "Mark a lesson as done, or not done, whenever you like", "A backup now holds your library and settings, and shows what is inside before you add it"] },
  { version: "0.4", date: "2026-12-23", notes: ["Sepia, a warm theme for long reading", "Settings has new sections: Accessibility, Features and App", "Choose the column width, straight edges, and the voice and speed of Listen", "Reset my settings, in Storage, with Undo"], open: ["appearance", "Choose your theme"] },
  { version: "0.3", date: "2026-12-23", notes: ["A calmer look that is easier on the eyes when you read for long", "The look you know is still there: choose Bold in Settings, Appearance"], open: ["appearance", "Choose your look"] },
  { version: "0.2", date: "2026-12-23", notes: ["Progress that can’t be read is kept aside, and you can download it in Settings", "You are told when your browser can’t save your progress"] },
  { version: "0.1.1", date: "2026-12-23", notes: ["A link to the course now shows a picture when you share it"] },
  { version: "0.1", date: "2026-12-23", notes: ["A course on software engineering, from the first line of code to the design of large systems", "Drawings to step through, charts with sliders, and code with the output it really printed", "Paths for different goals, a practice quiz and flashcards", "Lessons you can keep for reading without a connection"] },
];

// Names are permanent: they hold people's progress.
export const KEYS = { look: "learn-look", seen: "learn-seen-version", read: "learn-read", theme: "learn-theme", contrast: "learn-contrast", motion: "learn-motion", speech: "learn-speech", library: "learn-library", remember: "learn-remember", ai: "learn-ai", cards: "learn-cards", language: "learn-language", backup: "learn-last-backup", reading: "learn-reading" };

export const COURSE = {
  app: "promptuary-learn", // in the names of backups, and the repo on GitHub: never change it
  name: "Learn",
  called: "Learn", // in a sentence: "a backup from …"
  about: "A course on software engineering, from the first line of code to the design of large systems. Free, with no account.",
  credit: "The outline follows well-known university and open courses. Every lesson links to its sources. This course is not made by the makers of them.",
  sample: { text: "A program is a list of small steps. The computer follows them exactly, even when they are wrong.", code: "if loss &lt;= 0.1 and step != 0: return w1lI0O" }, // in Settings, Reading
  tryWord: "cache", // a word the search always finds
  offline: true, // is there a sw.js?
  colour: (name) => `var(--pr-${name})`, // the colour of a module, named in its first line in content/
  corrections: {}, // lesson: [["2026-12-24", "What was wrong, and what is right now"]]. Readers see it at the end of the lesson
  kinds: { v: "pr-violet-ink", m: "pr-magenta-ink", c: "pr-coral-ink", a: "pr-amber-ink", t: "pr-teal-ink" }, // the colours of boxes in drawings
  help: [
    ["Getting started", "<p>New to all of this? Begin with the first lesson and press Next. Know some already? Choose a path for your goal, or search for a topic.</p><p><button class=\"btn\" data-go=\"paths\">Show the paths</button></p>"],
    ["Code", "<p>Every example marked Output was really run, and that is what it printed. Copy it, change one thing, and run it again.</p><p><button class=\"btn\" data-go=\"set-up\">Set up your computer</button></p>"],
  ],
};
