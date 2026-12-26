// What the page voices.html of the dev server and the dev server tell each other.
import type { Voice } from "./quiz";

/** What the ear said about a recording. */
export type Mark = "good" | "again";
export interface ReviewClip {
  /** Made from the recording and its words: when one of them changes, the mark no longer counts. */
  of: string;
  mark: Mark | null;
  /** Which of the takes it is, if it is one of them. */
  narrator: string | null; way: string | null;
}
export interface ReviewLine {
  name: string;
  /** What is spoken. */
  text: string;
  /** What the game shows, where it differs. */
  shown: string | null;
  /** By speaker; null: there is no recording yet. */
  clips: Partial<Record<Voice, ReviewClip | null>>;
  note: string;
}
/** One of the voices to choose from. */
export interface Narrator { name: string; speaker: Voice; about: string }
export interface Review {
  lines: ReviewLine[];
  /** Empty if the quiz has no folder takes/. */
  narrators: Narrator[]; ways: string[];
}
export type ReviewChange = { clip: string; of: string; mark: Mark | null } | { line: string; note: string } | { narrator: string } | { clip: string; way: string };
