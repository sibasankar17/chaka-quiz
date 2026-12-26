// Konark's own maths: the wheel of stone.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { same } from "../../engine/text";
import * as T from "../../quizzes/konark/turning";
import { loadQuiz, moreOf } from "../../tools/load";

describe("the wheel of stone", () => {
  it("PLAY-4 PACE-1 the wheel turns by the shortest way, or at least half a round on; slow to start, slow to stop", () => {
    for (const n of [3, 8, 24]) for (let q = 0; q < n; q++) for (const rot of [0, 77, -1234.5]) {
      const a = T.turnTo(rot, q, n), b = T.spinTo(rot, q, n);
      expect(T.spokeOnTop(a, n)).toBe(q); expect(Math.abs(a - rot)).toBeLessThanOrEqual(180.0001); expect(T.spokeOnTop(b, n)).toBe(q); expect(rot - b).toBeGreaterThanOrEqual(150); expect(rot - b).toBeLessThanOrEqual(510);
    }
    expect(T.stoneEase(0)).toBe(0); expect(T.stoneEase(1)).toBe(1); let was = 0;
    for (let t = 0; t <= 1; t += .01) { const v = T.stoneEase(t); expect(v).toBeGreaterThanOrEqual(was); expect(v).toBeLessThanOrEqual(1); was = v; }
    expect(T.stoneEase(.05)).toBeLessThan(.05); expect(1 - T.stoneEase(.95)).toBeLessThan(.05);
  });
});

describe("the small quizzes for everybody at the venue", async () => {
  const more = moreOf("konark"), all = await Promise.all(more.names.map(n => loadQuiz(n, more.dir))), page = readFileSync("quizzes/konark/public/more/index.html", "utf8");
  it("have no mistakes, and ten questions each", () => { expect(all.length).toBeGreaterThanOrEqual(12); for (const l of all) { expect(l.mistakes).toEqual([]); expect(l.quiz.questions).toHaveLength(10); } });
  it("each has a link on the page of the visitors, under its own title, and no link leads nowhere", () => {
    const links = [...page.matchAll(/<a href="([a-z-]+)\/">([^<]+)</g)].map(m => [m[1], m[2]]).sort(); expect(links).toEqual(all.map(l => [l.quiz.name, l.quiz.title]).sort());
  });
  it("each comes in Odia, Hindi and English, with the same right answers", () => {
    for (const t of new Set(more.names.map(n => n.replace(/-\w+$/, "")))) {
      const l = ["or", "hi", "en"].map(x => all.find(q => q.quiz.name === `${t}-${x}`)!); expect(l.map(q => q.quiz.page.lang)).toEqual(["or", "hi", "en"]);
      expect(new Set(l.map(q => q.quiz.questions.map(x => x.right).join())).size).toBe(1);
    }
  });
  it("no story says the right answer", () => {
    const told = all.flatMap(l => l.quiz.questions.filter(q => q.story && same(q.story).includes(same(q.options[q.right!].replace(/(ଟି| Lake| ହ୍ରଦ| झील)$/, "")))).map(q => `${l.quiz.name}: ${q.ask}`)); expect(told).toEqual([]);
  });
  it("the visitors have a group that is no village, and a way there", async () => {
    const { quiz } = await loadQuiz("konark"); expect(quiz.event.visitors).toBeTruthy(); expect(quiz.event.groups).not.toContain(quiz.event.visitors); expect(quiz.way?.href).toBe("more/"); expect(page).toContain('href="../#visitor"');
  });
});
