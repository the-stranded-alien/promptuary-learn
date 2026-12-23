// Starts the course. What it is made of is in kit/, what is special about it in config.js.
import { start } from "./kit/lessons.js";
import { FlashCards, PracticeQuiz } from "./kit/practice.js";

await start({ elements: { "practice-quiz": PracticeQuiz, "flash-cards": FlashCards } });
