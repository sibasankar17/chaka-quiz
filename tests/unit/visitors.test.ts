// Visitors: somebody who belongs to none of the groups plays along, sees their own result, and is never in the contest.
import { beforeEach, describe, expect, it } from "vitest";
import { Party, type Entry, type Shelf } from "../../engine/party";
import { makeQuiz } from "../../engine/make";
import { readQuestions } from "../../engine/read";

const KEY = "ABCDA", T = 1_000_000;
class Memory implements Shelf {
  rows = new Map<string, Entry>(); meta = new Map<string, string>();
  add(w: Entry) { this.rows.set(w.id, w); } rename(l: readonly Entry[]) { for (const w of l) this.rows.set(w.id, w); } remove(id: string) { this.rows.delete(id); }
  clear() { this.rows.clear(); this.meta.clear(); } set(k: string, v: string | null) { if (v === null) this.meta.delete(k); else this.meta.set(k, v); }
}
let box: Memory, p: Party, no = 0;
const wake = (visitors = "Guest") => new Party(box, [...box.rows.values()], new Map(box.meta), { choices: [4, 4, 4, 4, 4], groups: true, places: ["Puri"], visitors, key: () => KEY, token: () => "t" + ++no, random: () => 0 });
const join = (n: number, village: string, answers = KEY) => p.join({ req: String(n).padStart(16, "0"), round: p.round, name: "N" + n, village, answers, helped: 0 }, T + n).entry;
const mine = (w: Entry) => p.mine({ list: [{ id: w.id, token: w.token }] });
beforeEach(() => { box = new Memory(); no = 0; p = wake(); p.open(); });

describe("visitors", () => {
  it("are told so at once, however the group is written", () => {
    expect(p.reply(join(1, "Guest"), p.view(T))).toMatchObject({ guest: true, visitor: true }); expect(p.reply(join(2, " guest. "), p.view(T))).toMatchObject({ visitor: true });
    const own = p.reply(join(3, "Puri"), p.view(T)); expect(own).not.toHaveProperty("guest"); expect(own).not.toHaveProperty("visitor");
  });
  it("are not in the ranks, the awards, the draw or the list of villages, but they are counted", () => {
    const best = join(1, "Guest"); join(2, "Guest"); join(3, "Guest"); join(4, "Puri", "DDDDD"); p.close();
    expect(p.view(T).count).toBe(4); expect(p.view(T).villages).toEqual([{ v: "Puri", n: 1 }]); p.spin(0); expect(p.spins[0]).toMatchObject({ a: "D", hits: 1, names: ["N4"] });
    p.reveal(); const v = p.view(T); expect(v.top!.map(w => w.name)).toEqual(["N4"]); expect(v.awards!.cup ?? null).toBeNull();
    const m = mine(best); expect(m.of).toBe(1); expect(m.key).toBe(KEY); expect(m.mine[0]).toMatchObject({ guest: true, visitor: true, right: 5, answers: KEY }); expect(m.mine[0].rank).toBeUndefined();
    expect(p.entries().map(e => [e.name, e.rank, e.visitor])).toEqual([["N4", 1, undefined], ["N1", 0, true], ["N2", 0, true], ["N3", 0, true]]);
  });
  it("nothing can be drawn if only visitors have played", () => { join(1, "Guest"); p.close(); expect(() => p.spin(0)).toThrow("empty"); });
  it("whoever is none after all is in the contest once the village is corrected, and the other way round", () => {
    const w = join(1, "Guest"), x = join(2, "Puri"); p.edit({ id: w.id, name: w.name, village: "Puri" }); p.edit({ id: x.id, name: x.name, village: "Guest" }); p.close(); p.reveal();
    expect(p.view(T).top!.map(e => e.id)).toEqual([w.id]); expect(mine(w).mine[0]).toMatchObject({ rank: 1 }); expect(mine(x).mine[0].visitor).toBe(true);
  });
  it("stay visitors after the server has slept, and are gone after a reset", () => {
    const w = join(1, "Guest"); p = wake(); expect(p.isGuest(p.all[0])).toBe(true); p.close(); p.reset(); p.open(); expect(p.isGuest(w)).toBe(false);
  });
  it("one who comes late is both, and in the contest neither before nor after a correction", () => {
    join(1, "Puri"); p.close(); p.reveal(); const w = join(2, "Guest"); expect(mine(w).mine[0]).toMatchObject({ guest: true, visitor: true });
    p.edit({ id: w.id, name: w.name, village: "Puri" }); expect(mine(w).mine[0]).toMatchObject({ guest: true }); expect(mine(w).mine[0].visitor).toBeUndefined(); expect(p.view(T).top).toHaveLength(1);
  });
  it("without such a group everybody is in the contest", () => { p = wake(""); p.open(); expect(p.isGuest(join(1, "Guest"))).toBe(false); });
  it("the group is named in quiz.ts, and only a quiz with groups has it", () => {
    const md = "# T\n" + [1, 2, 3].map(n => `${n}. Q${n}?\n- a *\n- b\n`).join(""), of = (groups: boolean) => makeQuiz("", readQuestions(md), { options: { together: true, groups }, event: { visitors: "Guest" } }).event.visitors;
    expect(of(true)).toBe("Guest"); expect(of(false)).toBe("");
  });
});
