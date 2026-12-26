// The small quizzes in English: the framework's own words, and the way back to the list.
import type { QuizFile } from "../../../engine/quiz";

export default {
  page: { colour: "#4a0d1d" }, way: { href: "../", text: ["More quizzes"] },
  // for the voice only: a date is read as words
  voices: { spelling: { 28: "twenty-eighth", 12: "twelfth", 1913: "nineteen thirteen", 1936: "nineteen thirty-six", 2021: "twenty twenty-one", 2023: "twenty twenty-three", 2026: "twenty twenty-six" } },
} satisfies QuizFile;
