// The AI narrator as the phone knows it. It is asked long before its answer is needed, so nobody ever waits for it: what has not come by then is said by the rules.
import { AHEAD, APART, FIRST, type AiNote, type Going, type Moment, type Plan } from "../../../engine/narrate";
import { ONLINE } from "../services/env";
import { asking, round } from "./state.svelte";
import { built } from "../../../engine/round";
import { N } from "../facts";
import { askAi } from "../services/ai";

let plan: Plan | null = null, off = false, askedAt = -9, t = 0, no = 0, used: string[] = [], ownAt = -9, pace: number[] = [], paced = 0, began = 0;
/** A new one for every game, out of nothing but chance. */
const newId = () => [...crypto.getRandomValues(new Uint8Array(4))].map(b => b.toString(16).padStart(2, "0")).join("");
let id = newId();

/** The debug log of the dev server: what was asked and answered, and who chose each word. A finished quiz has none of it. */
export interface Step { at: number; kind: "ask" | "answer" | "none" | "ai" | "rules"; clip?: string; text?: string; going?: Going; note?: AiNote }
export const trace = $state<Step[]>([]);
const debug = (s: () => Omit<Step, "at">) => { if (ON_DEV) { trace.unshift({ at: Date.now(), ...s() }); trace.length = Math.min(trace.length, 80); } };

/** What the rules noticed about the player; they only count it here. */
const zero = { skips: 0, changes: 0, hurries: 0, chances: 0 }, seen = { ...zero };
/** Stories: true once one was followed to its end, by ear or by eye. Opening one is not yet listening to it. */
const stories = new Map<number, boolean>();
export const followed = (q: number, toTheEnd: boolean) => { if (toTheEnd || !stories.has(q)) stories.set(q, toTheEnd); };
export const noticed = (what: keyof typeof zero) => { seen[what]++; };

/** A new question is on show. One question to the AI is enough for the next few answers. */
export function ahead() {
  if (!ON_AI || !ONLINE && !ON_DEV || off) return; const done = built(round), last = round.last.at(-1); began ||= Date.now(); if (last && done > paced && round.spent[last.q] > 0) pace = [...pace, Math.max(1, Math.round(round.spent[last.q]))].slice(-8); paced = done;
  if (done < FIRST || done - askedAt < AHEAD && done >= askedAt || done >= N - APART) return;
  clearTimeout(t); t = window.setTimeout(() => {                    // not for somebody who only turns the pages
    if (!asking() || !navigator.onLine) return; askedAt = done; const has = (l: readonly boolean[]) => l.filter(Boolean).length, mean = (l: readonly number[]) => Math.round(l.reduce((a, b) => a + b, 0) / Math.max(1, l.length));
    const going: Going = { id, pace, minutes: Math.round((Date.now() - began) / 60000), second: has(round.kept), done, of: N, seconds: mean(round.spent.filter((s, q) => s > 0 && round.answers[q] != null)), lately: mean(pace.slice(-3)),
      stories: [...stories.values()].filter(Boolean).length, left: [...stories].filter(([q, end]) => !end && q !== round.cur).length, guesses: has(round.helped), ...seen };
    // busy: it is asked again after the next answer
    const game = no; debug(() => ({ kind: "ask", going }));
    // only what is not zero: an empty number says nothing
    void askAi({ ...Object.fromEntries(Object.entries(going).filter(([, n]) => Array.isArray(n) ? n.length : n)) as unknown as Going, used: used.filter(c => /^(a|wait|fast)\d/.test(c)).slice(-4) }).then(r => {
      debug(() => ({ kind: r.plan ? "answer" : "none", note: r.note, text: r.never ? "There is no AI on the test server." : r.plan ? "" : "No answer." }));
      if (r.never) off = true; else if (game !== no) return; else if (r.busy) askedAt = done - AHEAD + 1; else if (r.plan) plan = r.plan;
    });
  }, 1500);
}
const said = (clip: string, byAi: boolean) => { debug(() => ({ kind: byAi ? "ai" : "rules", clip })); used = [...used, clip].slice(-8); return clip; };
/** The clip for a word after an answer. */
export const praise = (byRule: string) => { const c = ON_AI && plan?.praise.shift(); return said(c || byRule, !!c); };
/** Which line of a moment, 0 for the first. The same one is never said twice running. */
export function which(m: Exclude<Moment, "praise"> | "know" | "luck", byRule: number, last?: number): number {
  if (m === "fast") noticed("hurries"); if (m === "luck") noticed("chances"); const c = ON_AI && (m === "wait" || m === "fast") && plan?.picks[m], i = c ? +c.replace(/\D/g, "") - 1 : -1; if (c) delete plan!.picks[m as "wait"];
  const k = i >= 0 && i !== last ? i : byRule; said((m === "luck" ? "r" : m) + (k + 1), i >= 0 && k === i); return k;
}
/** A line of its own, each only once and not too close together: it is added when the header has nothing else to say. */
export function own(): string { const done = built(round); if (!ON_AI || !plan?.own.length || done - ownAt < APART && done >= ownAt) return ""; const o = plan.own.shift()!; ownAt = done; debug(() => ({ kind: "ai", text: o })); return o; }
/** A new game. */
export function forget() { no++; plan = null; askedAt = ownAt = -9; Object.assign(seen, zero); stories.clear(); used = pace = []; began = paced = 0; id = newId(); clearTimeout(t); }
