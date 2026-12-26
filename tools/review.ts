// The list behind voices.html: every line, its recordings, what was said about them, and the voices to choose from. Only the dev server has it;
// nothing of it gets into the game but the recordings that are chosen. Marks and notes are kept in voice.json beside questions.md.
import { createHash } from "node:crypto";
import { createReadStream, existsSync, readFileSync, writeFileSync } from "node:fs";
import type { IncomingMessage } from "node:http";
import { dirname, resolve } from "node:path";
import type { Plugin } from "vite";
import type { Mark, Review } from "../engine/review";
import { loadQuiz, type Loaded } from "./load";
import { bestWays, markOf, takeFile, takesOf, use, whichTake } from "./takes";
import { spokenLines, writtenLines } from "./voice";

interface Kept { marks: Record<string, { mark: Mark; of: string }>; notes: Record<string, string> }
const fileOf = (l: Loaded) => resolve(l.dir, "voice.json");
function kept(l: Loaded): Kept { const f = fileOf(l), k = existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) as Partial<Kept> : {}; return { marks: k.marks ?? {}, notes: k.notes ?? {} }; }
const keep = (l: Loaded, k: Kept) => writeFileSync(fileOf(l), JSON.stringify(k, null, 1) + "\n");

export function reviewOf(l: Loaded): Review {
  const { marks, notes } = kept(l), written = writtenLines(l.quiz), speakers = l.file.voices?.speakers ?? (["f", "m"] as const), t = takesOf(l.dir);
  return { narrators: t.voices, ways: t.ways, lines: [...spokenLines(l.quiz, l.file).lines].map(([name, text]) => ({ name, text, shown: written.has(name) && written.get(name)!.trim() !== text ? written.get(name)! : null, note: notes[name] ?? "",
    clips: Object.fromEntries(speakers.map(v => {
      const sound = markOf(resolve(l.dir, "public/voice", v, name + ".mp3")); if (!sound) return [v, null];
      const of = createHash("sha1").update(sound).update(text).digest("hex").slice(0, 10), m = marks[`${v}/${name}`]; return [v, { of, mark: m?.of === of ? m.mark : null, ...whichTake(l.dir, t, v, name, sound) }];
    })) })) };
}

/** Does what the page asks for. False: it is not about a line or a voice of this quiz. */
export function change(l: Loaded, c: Partial<Record<string, unknown>>): boolean {
  const { lines } = spokenLines(l.quiz, l.file), clip = typeof c.clip === "string" && /^[fm]\//.test(c.clip) && lines.has(c.clip.slice(2)) ? { speaker: c.clip[0] as "f" | "m", line: c.clip.slice(2) } : null;
  if (typeof c.narrator === "string") {
    const t = takesOf(l.dir), v = t.voices.find(v => v.name === c.narrator); if (!v) return false; use(l.dir, v.name, v.speaker, bestWays(l.dir, t, v.name, lines)); return true;
  }
  if (clip && typeof c.way === "string") {
    const t = takesOf(l.dir), { narrator } = whichTake(l.dir, t, clip.speaker, clip.line, markOf(resolve(l.dir, "public/voice", c.clip + ".mp3")));
    if (!narrator || !t.ways.includes(c.way) || !existsSync(takeFile(l.dir, narrator, clip.line, c.way))) return false; use(l.dir, narrator, clip.speaker, new Map([[clip.line, c.way]])); return true;
  }
  const k = kept(l);
  if (typeof c.line === "string" && typeof c.note === "string") {
    if (!lines.has(c.line)) return false; const note = c.note.trim().slice(0, 300); if (note) k.notes[c.line] = note; else delete k.notes[c.line];
  } else if (clip && typeof c.of === "string" && /^[0-9a-f]{10}$/.test(c.of) && (c.mark === null || c.mark === "good" || c.mark === "again")) {
    if (c.mark) k.marks[c.clip as string] = { mark: c.mark, of: c.of }; else delete k.marks[c.clip as string];
  } else return false;
  keep(l, k); return true;
}

async function bodyOf(req: IncomingMessage): Promise<Partial<Record<string, unknown>>> {
  let text = ""; for await (const part of req) { text += String(part); if (text.length > 4000) throw Error("too long"); }
  const v: unknown = JSON.parse(text); if (!v || typeof v !== "object") throw Error("not understood"); return v;
}

export const voiceReview = (first: Loaded): Plugin => ({ name: "voice-review", apply: "serve", configureServer(server) {
  server.middlewares.use((req, res, next) => {
    const path = req.url?.split("?")[0] ?? "", take = /^\/takes\/([\w-]+)\/([\w-]+)\.([\w-]+)\.mp3$/.exec(path); if (path !== "/voices.json" && !take) return next();
    const answer = (code: number, body: unknown) => { res.statusCode = code; res.setHeader("content-type", "application/json"); res.setHeader("cache-control", "no-store"); res.end(JSON.stringify(body)); };
    if (take) {
      const t = takesOf(first.dir), [, who, line, way] = take, f = takeFile(first.dir, who, line, way); if (!t.voices.some(v => v.name === who) || !t.ways.includes(way) || !existsSync(f)) return answer(404, { error: "no such take" });
      res.setHeader("content-type", "audio/mpeg"); createReadStream(f).pipe(res); return;
    }
    void (async () => {
      if (req.method !== "GET" && req.method !== "POST") return answer(405, { error: "only GET and POST" });
      const load = () => loadQuiz(first.quiz.name, dirname(first.dir)); if (req.method === "GET") return answer(200, reviewOf(await load()));
      // only this page may write, not any page that happens to be open in the same browser
      if (req.headers.origin !== `http://${req.headers.host}` || !req.headers["content-type"]?.startsWith("application/json")) return answer(403, { error: "not from this page" });
      const l = await load(); return change(l, await bodyOf(req)) ? answer(200, reviewOf(l)) : answer(400, { error: "no such line or voice" });
    })().catch((e: unknown) => answer(400, { error: e instanceof Error ? e.message : String(e) }));
  });
} });
