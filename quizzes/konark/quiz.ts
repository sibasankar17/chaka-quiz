// The Konark quiz: 24 questions, 24 spokes, one Sun Temple. Family gathering, December 2026.
// Questions and stories: questions.md · words: words.ts · looks, sounds and own screens: look.ts · voices, pictures: public/
import type { QuizFile } from "../../engine/quiz";
import { CLIPS, PICTURES } from "./clips";
import { ALIKE, DEMO_PEOPLE, DEMO_VILLAGES, NOTES, TAGS } from "./names";
import { SPOKEN } from "./spoken";
import { VILLAGES } from "./villages";
import { HEADER, WORDS } from "./words";

export default {
  options: { together: true, secret: true, draw: true, groups: true, others: true, help: true, twice: [7, 14, 16, 20], ai: true },
  header: HEADER, words: WORDS,
  page: { lang: "or", colour: "#4a0d1d", icon: "art/icon.png", preload: ["font/or.woff2"] },
  voices: { speakers: ["f", "m"], clips: CLIPS, spoken: SPOKEN },
  pictures: PICTURES, effects: ["wood", "stone", "bell"],
  // for whoever is not of the community: the small quizzes in more/, and this one as a visitor (public/more/index.html)
  way: { href: "more/", text: ["ଆମ ସମାଜର ନୁହଁନ୍ତି? ଆପଣ ବି ଖେଳନ୍ତୁ!", "आप भी खेलिए · You can play too"], visitor: ["ଆହୁରି କୁଇଜ୍", "और क्विज़ · More quizzes"] },
  event: {
    terms: { one: "wheel", many: "wheels", draw: "the Sun wheel" }, notes: NOTES, groups: VILLAGES, visitors: "ଅତିଥି", tags: TAGS, sounds: ALIKE, zone: 330, sample: { people: DEMO_PEOPLE, groups: DEMO_VILLAGES } },      // India time
} satisfies QuizFile;
