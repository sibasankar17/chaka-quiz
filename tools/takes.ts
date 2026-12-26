// takes/ of a quiz: every sentence in every voice of the notebook, takes/<voice>/<line>.<way>.mp3, and voices.json, which says who they are.
// What is chosen is copied into public/voice. The recordings there are the only record of the choice.
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import type { Voice } from "../engine/quiz";
import type { Narrator } from "../engine/review";

export interface Takes { ways: string[]; voices: Narrator[] }
const WORD = /^[A-Za-z][\w-]*$/;
export function takesOf(dir: string): Takes {
  const f = resolve(dir, "takes/voices.json"); if (!existsSync(f)) return { ways: [], voices: [] };
  const t = JSON.parse(readFileSync(f, "utf8")) as Takes; if (![...t.ways, ...t.voices.map(v => v.name)].every(w => WORD.test(w))) throw Error("takes/voices.json: names of letters only"); return t;
}
export const takeFile = (dir: string, who: string, line: string, way: string) => resolve(dir, "takes", who, `${line}.${way}.mp3`);

const known = new Map<string, { at: string; mark: string }>();
/** The same for the same recording. Read again only when the file has changed. */
export function markOf(file: string): string | null {
  const s = statSync(file, { throwIfNoEntry: false }); if (!s) return null; const at = `${s.mtimeMs} ${s.size}`, k = known.get(file); if (k?.at === at) return k.mark;
  const mark = createHash("sha1").update(readFileSync(file)).digest("hex"); known.set(file, { at, mark }); return mark;
}
/** Which take a recording of the game is. */
export function whichTake(dir: string, t: Takes, speaker: Voice, line: string, mark: string | null) {
  if (mark) for (const v of t.voices) if (v.speaker === speaker) for (const way of t.ways) if (markOf(takeFile(dir, v.name, line, way)) === mark) return { narrator: v.name, way };
  return { narrator: null, way: null };
}
/** The first way, or another one where the first is far longer or shorter than its words suggest: a word may be missing or said twice. */
export function bestWays(dir: string, t: Takes, who: string, lines: ReadonlyMap<string, string>): Map<string, string> {
  const pace = (line: string, way: string) => { const s = statSync(takeFile(dir, who, line, way), { throwIfNoEntry: false }); return s ? s.size / lines.get(line)!.length : null; };
  const all = [...lines].filter(([, text]) => text.length > 12).flatMap(([n]) => t.ways.map(w => pace(n, w))).filter(p => p !== null).sort((a, b) => a - b), mid = all[all.length >> 1] ?? 1;
  return new Map([...lines.keys()].flatMap(n => {
    const there = t.ways.filter(w => pace(n, w) !== null), fits = there.find(w => { const p = pace(n, w)! / mid; return lines.get(n)!.length <= 12 || p > .65 && p < 1.5; }), way = fits ?? there[0]; return way ? [[n, way] as const] : [];
  }));
}
export function use(dir: string, who: string, speaker: Voice, ways: ReadonlyMap<string, string>) {
  mkdirSync(resolve(dir, "public/voice", speaker), { recursive: true }); for (const [line, way] of ways) copyFileSync(takeFile(dir, who, line, way), resolve(dir, "public/voice", speaker, line + ".mp3"));
}
