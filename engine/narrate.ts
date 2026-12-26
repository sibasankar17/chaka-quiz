// The AI beside the rules. The rules alone decide when something is said, and what is said if the AI is silent, slow or not there.
// Where several recorded lines would do, the AI may say which one fits; and now and then it may add one short line of its own. It never takes the place of anything.
import type { Random } from "./rules";
import type { Words } from "./words";

/** The moments with a choice: a word after an answer, somebody leaves a story, or hurries. */
export const MOMENTS = ["praise", "wait", "fast"] as const;
export type Moment = (typeof MOMENTS)[number];
/** Words after an answer: clips a1 to a8, in turn. */
export const PRAISES = 8, praiseAt = (done: number) => "a" + (done % PRAISES + 1);
/** The AI is asked after so many answers, when there is something to see of the player, and again after so many more: three times in a game of 24.
 *  Each time it picks so many words of praise and writes so many lines of its own, which come at least so many answers apart. */
export const FIRST = 3, AHEAD = 6, PRAISE = 4, OWN = 2, APART = 3;

/** All that the phone tells of the player: numbers. No name, no village, no answer, no question. */
export interface Going {
  /** Made up by the phone for this one game, and tied to nothing else: it only tells that two questions to the AI are about the same player. */
  id: string;
  done: number; of: number;
  /** For one question: over the whole game, and over the last few answers. 0: not known, because the page was loaded anew in the middle of the game. */
  seconds: number; lately: number;
  /** The same for each of the last answers, the newest last; and minutes since the game began. */
  pace: number[]; minutes: number;
  /** Stories followed to the end, and broken off. */
  stories: number; left: number;
  /** Questions passed by, answers changed, guesses of the game taken, rushes, and questions left to chance. */
  skips: number; changes: number; guesses: number; hurries: number; chances: number;
  /** Second chances used: answered, heard the story, and thought again. */
  second: number;
}
export interface Asked extends Going { used: string[] }
/** `note`: only from a test server, for the debug log of the dev page. */
export interface Plan { picks: Partial<Record<Moment, string>>; praise: string[]; own: string[]; note?: AiNote }

/** The recorded lines for each moment, by the name of the clip. */
export const choicesOf = (w: Words, praise: Readonly<Record<string, string>>): Record<Moment, Map<string, string>> => {
  const all = (name: string, texts: readonly string[]) => new Map(texts.map((t, i) => [name + (i + 1), t] as const)), { wait, fast } = w.lines.tease;
  return { praise: new Map(Array.from({ length: PRAISES }, (_, i) => "a" + (i + 1)).flatMap(c => praise[c] ? [[c, praise[c]] as const] : [])), wait: all("wait", wait), fast: all("fast", fast) };
};

const NUMBERS = ["done", "of", "seconds", "lately", "stories", "left", "skips", "changes", "guesses", "hurries", "chances", "minutes", "second"] as const satisfies readonly (keyof Going)[], PACE = 8;
const small = (x: unknown) => Math.max(0, Math.min(999, Math.round(Number(x)) || 0));
/** What a phone sent, made safe: small whole numbers and names of clips that exist. */
export function askedOf(d: Record<string, unknown>, choices: Record<Moment, Map<string, string>>): Asked {
  const n = Object.fromEntries(NUMBERS.map(k => [k, small(d[k])])) as unknown as Going, known = (c: unknown): c is string => typeof c === "string" && MOMENTS.some(m => choices[m].has(c));
  return { ...n, id: /^[0-9a-f]{8}$/.test(String(d.id)) ? String(d.id) : "", pace: (Array.isArray(d.pace) ? d.pace : []).slice(-PACE).map(small), used: (Array.isArray(d.used) ? d.used : []).filter(known).slice(-8) };
}

/** The rules read the numbers, not the AI: a small one takes somebody who changes every answer for "steady". What the player is like, and what a line could be about. */
const TRAITS: readonly [when: (g: Going) => boolean, is: string, idea: string][] = [
  [g => g.lately > 0 && g.lately < 5, "hasty", "teasing somebody who runs ahead of the narrator"],
  [g => g.lately >= 5 && g.lately < g.seconds * .7, "speeding up", "the pace that has come into the game"],
  [g => g.lately > 35, "thinks long", "good things need their time"],
  [g => g.lately <= 35 && g.lately > g.seconds * 1.5, "slowing down", "a deep breath, a short rest"],
  [g => g.left > 1 || g.left > 0 && g.left * 2 >= g.stories, "leaves stories half heard", "the narrator would have loved to finish the story"],
  [g => g.stories > 1 && g.stories >= g.done * .6 && g.left * 3 < g.stories, "loves the stories", "the narrator is glad to be listened to so well"],
  [g => g.changes > 1, "often in two minds", "two thoughts in one head, said with a smile"],
  [g => g.guesses > 1, "leans on the game's guesses", "narrator and player as good companions"],
  [g => g.skips > 2, "passes questions by", "what was passed by waits patiently"],
  [g => g.chances > 1, "trusts to luck", "luck as a friend"],
  [g => g.done >= g.of * .6, "nearly there", "the end of the road is in sight"],
];
const ANYTIME = ["laughing together", "a proverb about beginning and finishing", "how the work looks from a little further away", "curiosity for what comes next", "the family looking on", "a hand that grows surer with every piece"];
/** In a few words; and `n` ideas for lines, the first out of what the player does. They take turns, so that a game hardly hears one twice; which of a turn's
 *  ideas is taken is left to chance, because people who sit side by side should not hear the same. */
export function readPlayer(g: Going, n: number, random: Random = Math.random): { is: string; ideas: string[] } {
  const all = TRAITS.filter(([when]) => when(g)), turn = Math.floor(g.done / AHEAD), from = <T>(list: readonly T[], at: number) => list.map((_, i) => list[(i + at) % list.length]!);
  const own = from(all.map(([, , idea]) => idea), turn).slice(0, Math.max(1, n - 1));
  return { is: all.map(([, is]) => is).join(", ") || "steady", ideas: [...own, ...from(from(ANYTIME, turn * n).slice(0, n), Math.floor(random() * n))].slice(0, n) };
}

/** Everything about the player, in words that explain the numbers. What is nought is left out. */
export function statsOf(g: Going): string {
  const some = (n: number, text: string) => n ? [text.replace("#", String(n))] : [];
  return [`${g.done} of ${g.of} questions answered`, ...some(g.minutes, "# minutes played"), ...(g.pace.length ? [`seconds for the last answers, newest last: ${g.pace.join(", ")}`] : []), ...some(g.seconds, "# seconds on average"),
    ...some(g.stories, "stories heard to the end: #"), ...some(g.left, "stories broken off: #"), ...some(g.skips, "questions passed by: #"), ...some(g.changes, "answers changed: #"), ...some(g.second, "thought again after a story: #"),
    ...some(g.guesses, "took the game's guess: #"), ...some(g.chances, "let chance choose the question: #"), ...some(g.hurries, "asked to slow down: #")].join("; ");
}

/** What an own line may be made of. */
export interface Limits { letters: ReadonlySet<string>; secret: readonly string[]; never: readonly string[] }
export const OWN_LONGEST = 64;
/** Only letters that the quiz itself uses, so that it is in its language and its font has them; no word of any answer, so that it can be no hint;
 *  and none of `never`, so that nobody hears whether an answer was right. */
export function limitsOf(texts: readonly string[], options: readonly string[], never: readonly string[] = []): Limits {
  return { letters: new Set(texts.join("")), secret: [...new Set(options.flatMap(o => o.split(/[^\p{L}\p{M}\u200c\u200d]+/u)).filter(w => [...w].length > 2))].map(w => w.toLowerCase()), never: never.map(w => w.toLowerCase()) };
}
/** A short word counts only where a word begins: many harmless words have one somewhere inside. Endings do not matter. */
const has = (t: string, w: string) => [...w].length > 4 ? t.includes(w) : t.split(/[^\p{L}\p{M}\u200c\u200d]+/u).some(x => x.startsWith(w));
export function ownLine(text: unknown, l: Limits): string {
  const t = typeof text === "string" ? text.replace(/\s+/g, " ").replace(/'/g, "’").trim() : "", n = [...t].length; if (n < 6 || n > OWN_LONGEST) return "";
  return [...t].every(c => l.letters.has(c)) && !l.secret.some(w => has(t.toLowerCase(), w)) && !l.never.some(w => t.toLowerCase().includes(w)) ? t : "";
}
/** What is offered, as little as will do: what was not said a moment ago, and a moment only if this player is likely to come to it. In a mixed order and under letters
 *  that mean nothing, because an AI likes to take whatever is called 1. */
export interface Offer { of: Partial<Record<Moment, [code: string, text: string][]>>; clips: Map<string, string> }
export function offerOf(choices: Record<Moment, Map<string, string>>, a: Asked, random: Random = Math.random): Offer {
  const mixed = <T>(list: readonly T[]) => list.map(x => [random(), x] as const).sort((a, b) => a[0] - b[0]).map(([, x]) => x), clips = new Map<string, string>(), codes = mixed([..."bcdfghjkmnpqrstvwxz"]);
  const likely: Record<Moment, boolean> = { praise: true, wait: a.left > 0, fast: a.hurries > 0 || a.lately > 0 && a.lately < 5 }, of: Offer["of"] = {};
  for (const m of MOMENTS) if (likely[m]) {
    const all = [...choices[m]], fresh = all.filter(([c]) => !a.used.includes(c)), need = m === "praise" ? PRAISE : 1;
    of[m] = mixed(fresh.length >= need ? fresh : all).slice(0, need + 2).map(([clip, text]) => { const code = codes.pop()!; clips.set(code, clip); return [code, text]; });
  }
  return { of, clips };
}
/** The letters in an answer made into names of clips again. */
export const decoded = (said: unknown, { clips }: Offer): unknown => said && typeof said === "object" ? Object.fromEntries(Object.entries(said).map(([k, v]) => [k, k === "own" ? v : Array.isArray(v) ? v.map(c => clips.get(c as string)) : clips.get(v as string)])) : null;
/** What the AI said, with everything left out that was not on offer. */
export function planOf(said: unknown, choices: Record<Moment, Map<string, string>>, l: Limits): Plan {
  const s = (said && typeof said === "object" ? said : {}) as Record<string, unknown>, picks: Plan["picks"] = {};
  for (const m of MOMENTS) if (m !== "praise" && typeof s[m] === "string" && choices[m].has(s[m])) picks[m] = s[m];
  return { picks, praise: [...new Set((Array.isArray(s.praise) ? s.praise : []).filter((c): c is string => typeof c === "string" && choices.praise.has(c)))].slice(0, PRAISE), own: (Array.isArray(s.own) ? s.own : []).map(o => ownLine(o, l)).filter(Boolean).slice(0, OWN) };
}

/* ---------- what the organiser may see of it ---------- */
/** One question to the AI. `player`: how it read the numbers; `lines`: the words of praise it picked; `held`: lines of its own that were not let through; `why`: there was no answer; `by`: which AI; `tokens`: what it cost. */
export interface AiNote { at: number; ms: number; going: Going; player: string; lines: string[]; own: string[]; held: string[]; why: string; by?: string; tokens?: [sent: number, said: number] }
/** `rest`: until then it is not asked, because it said no more for now. The newest note comes first; null: nothing is new since `mark`, which the page sends along. */
export interface AiLog { key: boolean; asked: number; answered: number; rest: number; now: number; mark: string; notes: AiNote[] | null }
