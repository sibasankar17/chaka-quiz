// Asks an AI which of the recorded lines fits a player's next moments, and for a few short lines of its own. See engine/narrate.ts: the rules on the phone
// go on without it, and the event knows nothing of it, so whatever goes wrong here is only a reason to be silent for a while.
// Which AI is a matter of settings (http.ts): any provider that understands "chat/completions" will do. The organiser chooses; the others step in when that one is busy.
import { MOMENTS, OWN, PRAISE, askedOf, decoded, offerOf, ownLine, planOf, readPlayer, statsOf, type AiLog, type AiNote, type Asked, type Limits, type Moment, type Offer, type Plan } from "../../engine/narrate";
import { Refuse } from "../../engine/party";
import { clean } from "../../engine/text";
import { AI_OFF, aisOf, chosenAi, json, openDesk, type Ai, type Env } from "./http";
import { Limiter } from "./limit";

export interface Lines { lang: string; title: string; choices: Record<Moment, Map<string, string>>; limits: Limits }
/** PATIENCE: for the whole question. TURN: for one AI, if there is another to ask after it. */
const PATIENCE = 14000, TURN = 6500, REST = 60000, CHOICE = 30000, SOON = 3000;

/** Kept short on purpose: every word here is paid for with each question, and a small AI follows few rules better than many. */
const LABEL: Record<Moment, string> = { praise: `praise (pick ${PRAISE}, in order)`, wait: "wait (leaves a story, pick 1)", fast: "fast (hurries, pick 1)" };
const nameOf = (lang: string) => { try { return new Intl.DisplayNames("en", { type: "language" }).of(lang) ?? lang; } catch { return lang; } };
const rules = ({ lang }: Lines, { of }: Offer) => { const name = nameOf(lang); return `You help the narrator of a quiz in ${name} at a family gathering. You get all that is known of how one player plays; what is not listed did not happen. Pick the recorded lines that suit this player now, by letter. Then write ${OWN} lines of your own: each takes up something this player really does, a habit or a change, or else its idea.
Own lines: natural spoken ${name}, only ${name} letters, one complete sentence of 4 to 9 words, warm and playful, polite form of address, like the recorded ones. Say the idea in your own way, do not translate it. Never blame, never tell the player a number. No facts, no word about answers or about right and wrong.
Answer only with JSON: {${MOMENTS.filter(m => of[m]).map(m => m === "praise" ? `"praise":["letter",…]` : `"${m}":"letter"`).join(",")},"own":["…","…"]}
${MOMENTS.flatMap(m => of[m] ? [`${LABEL[m]}:\n${of[m].map(([c, t]) => `${c} ${t}`).join("\n")}`] : []).join("\n")}`; };
/** Strict, because Claude and OpenAI take it only so. The room for the answer is wide, because some think first and that counts too. */
const formOf = ({ of }: Offer) => { const list = { type: "array", items: { type: "string" } }, keys = [...MOMENTS.filter(m => of[m]), "own"]; return { type: "json_schema", json_schema: { name: "plan", strict: true, schema: { type: "object", additionalProperties: false, required: keys, properties: Object.fromEntries(keys.map(k => [k, k === "praise" || k === "own" ? list : { type: "string" }])) } } }; };

let asked = 0, answered = 0; const limit = new Limiter(), total = new Limiter(), notes: AiNote[] = [], KEPT = 40;
/** Until when each is left alone, because it said no more for now. */
const rest = new Map<string, number>(), resting = (a: Ai) => (rest.get(a.name) ?? 0) > Date.now();
/** The event knows the organiser's choice, and whether the quiz is open: at any other time nobody plays, so nothing is paid for. It is asked once in a while,
 *  not with each question, and a little sooner while the quiz is not open; if it does not say, the last word holds. Null: not open. */
let choice: string | undefined, open = false, askedChoice = 0;
async function chosen(env: Env, all: readonly Ai[], every: number): Promise<string | null> {
  if (Date.now() - askedChoice > (open ? every : Math.min(every, SOON))) {
    try { const d = await (await env.GAME.get(env.GAME.idFromName("quiz")).fetch("https://event/ai")).json() as { ai?: string; open?: boolean }; choice = d.ai; open = d.open === true; } catch { /* as before */ }
    askedChoice = Date.now();      // only now: whoever comes meanwhile asks too, instead of going by an old word
  }
  return open ? chosenAi(all, choice) : null;
}
/** Not every provider knows the form in which the answer is asked for. One that refuses it is asked plainly from then on; the words of the question say the same. */
const plain = new Set<string>();
async function plan(a: Asked, l: Lines, ais: readonly Ai[], note: AiNote): Promise<Plan> {
  const offer = offerOf(l.choices, a), { is, ideas } = readPlayer(a, OWN); note.player = is;
  // what this player was told before is still in the log, if the server has not slept since
  const before = a.id ? notes.filter(n => n !== note && n.going.id === a.id).flatMap(n => n.own).slice(0, 4) : [];
  // an AI is often busy for a moment only: then the next one is asked, or the same again if there is no other. The phone waits for none of it
  const signal = AbortSignal.timeout(PATIENCE), words = { messages: [{ role: "system", content: rules(l, offer) }, { role: "user", content: `Player ${a.id || "unknown"}: ${is}.\n${statsOf(a)}.${before.length ? `\nAlready said to this player, do not repeat: ${before.join(" / ")}` : ""}\nIdeas: ${ideas.map((x, i) => `${i + 1}. ${x}`).join("; ")}` }] };
  /** Status 0: no answer at all. If there is another AI, a silent one gets only its turn, and is then left alone for a while. */
  const ask = async (ai: Ai): Promise<{ status: number; text: string; failed?: unknown }> => {
    note.by = ai.name; const several = ais.length > 1, own = several ? AbortSignal.any([signal, AbortSignal.timeout(TURN)]) : signal;
    const go = (formal: boolean) => fetch(ai.url, { method: "POST", signal: own, headers: { "content-type": "application/json", authorization: "Bearer " + ai.key }, body: JSON.stringify({ model: ai.model, ...words, ...(formal ? { max_tokens: 2000, response_format: formOf(offer) } : {}) }) });
    try {
      const formal = !plain.has(ai.name); let r = await go(formal); if (r.status === 400 && formal) { r = await go(false); if (r.ok) plain.add(ai.name); }
      if ([401, 403, 429].includes(r.status)) rest.set(ai.name, Date.now() + REST);      // no more for now, or not with this key
      return { status: r.status, text: await r.text() };
    } catch (failed) { if (several && !signal.aborted) rest.set(ai.name, Date.now() + REST); return { status: 0, text: "", failed }; }
  };
  const good = (r: { status: number }) => r.status >= 200 && r.status < 300;
  let r = await ask(ais[0]!); for (const [i, wait] of [0, 700, 2000].entries()) {
    if (good(r) || signal.aborted) break; const next = ais[(i + 1) % ais.length]!; if (resting(next)) break; if (ais.length === 1 && r.status !== 503 && r.status !== 500 && r.status !== 529) break;
    await new Promise(go => setTimeout(go, ais.length > 1 ? Math.min(wait, 700) : wait || 400)); r = await ask(next);
  }
  if (!good(r)) throw r.failed ?? Error(String(r.status));
  const d = JSON.parse(r.text) as { choices?: { message?: { content?: string } }[]; usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number } }, text = d.choices?.[0]?.message?.content ?? "";
  const said = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)) as { own?: unknown } | null, p = planOf(decoded(said, offer), l.choices, l.limits);
  if (d.usage) note.tokens = [d.usage.prompt_tokens ?? 0, (d.usage.total_tokens ?? 0) - (d.usage.prompt_tokens ?? 0)];
  Object.assign(note, { lines: p.praise.map(c => l.choices.praise.get(c)!), own: p.own, held: (Array.isArray(said?.own) ? said.own : []).filter(o => !ownLine(o, l.limits)).map(o => clean(o).slice(0, 200)).filter(Boolean) }); return p;
}
/** For the log: what went wrong, in words. */
const reason = (e: unknown) => { const m = e instanceof Error ? e.name === "TimeoutError" ? "time" : e.message : ""; return ({ time: "the AI took too long", 429: "the AI's quota is used up", 503: "the AI is busy", 529: "the AI is busy", 401: "the AI does not accept the key", 403: "the AI does not accept the key", 404: "the AI does not know this model or address" } as Record<string, string>)[m] ?? (/^\d+$/.test(m) ? `the AI said ${m}` : "the answer could not be read"); };

/** POST /ai/log with the organiser's pass: the last questions to the AI. The event is only asked whether the pass is good.
 *  They are kept in memory and nowhere else, so they are gone when the server sleeps, and a busy Worker that runs in several places shows only a part. */
export async function aiLog(req: Request, env: Env, lines: Lines | null, cors: Record<string, string>): Promise<Response> {
  if (req.method !== "POST") return json({ error: "not_found" }, 404, cors); let pass = "", seen = "", live = false; try { const b = JSON.parse((await req.text()).slice(0, 500)) as { pass?: unknown; mark?: unknown; live?: unknown }; pass = String(b.pass ?? ""); seen = String(b.mark); live = b.live === true && openDesk(env, new URL(req.url)); } catch { /* no pass */ }
  const r = await env.GAME.get(env.GAME.idFromName("quiz")).fetch(new Request(new URL("/api", req.url), { method: "POST", body: JSON.stringify([{ id: 1, do: "desk", data: { pass } }]) }));
  const [, answer] = await r.json() as [unknown, { ok?: unknown } | undefined]; if (!answer?.ok) return json({ error: "signed_out" }, 401, cors);
  const markNow = () => [notes[0]?.at, asked, notes.filter(n => n.ms).length].join(), ais = aisOf(env), now = (mark: string): AiLog => ({ key: ais.length > 0 && !!lines, asked, answered, rest: Math.min(...ais.map(a => rest.get(a.name) ?? 0)) || 0, now: Date.now(), mark, notes: mark === seen ? null : notes });
  if (!live) return json(now(markNow()), 200, cors);
  // In development the line stays open, and each change goes out as a line of JSON the moment it happens. A Worker may not write to the answer of another request,
  // so this one looks into the memory itself; that costs nothing on one's own machine, but would keep a deployed Worker awake.
  let open = true; const text = new TextEncoder();
  return new Response(new ReadableStream<Uint8Array>({
    async start(to) {
      let quiet = 0; seen = "";
      try { while (open) { const mark = markNow(); if (mark !== seen) { to.enqueue(text.encode(JSON.stringify(now(mark)) + "\n")); seen = mark; quiet = 0; } else if (++quiet % 200 === 0) to.enqueue(text.encode("\n")); await new Promise(go => setTimeout(go, 50)); } } catch { /* the page has gone */ }
    }, cancel() { open = false; },
  }), { headers: { "content-type": "application/x-ndjson", "cache-control": "no-store", ...cors } });
}

/** POST /ai: what the phone tells of its player goes in, a Plan comes out. 404: there is no AI here, do not ask again. 429 and 503: not now. */
export async function answerAi(req: Request, env: Env, lines: Lines | null, cors: Record<string, string>): Promise<Response> {
  const all = aisOf(env), no = (error: string, status: number) => json({ error }, status, cors);
  if (req.method !== "POST") return no("not_found", 404); if (!all.length || !lines) return no("no_ai", 404);
  try {
    limit.hit("ai:" + (req.headers.get("cf-connecting-ip") || "local"), 600, 60000);
    const now = await chosen(env, all, openDesk(env, new URL(req.url)) ? 500 : CHOICE); if (now === null) return no("not_open", 503); if (now === AI_OFF) return no("ai_off", 503);
    const ais = [...all.filter(a => a.name === now), ...all.filter(a => a.name !== now)].filter(a => !resting(a)); if (!ais.length) return no("ai_rests", 503);
    total.hit("ai", 4000, 3600000);
    const text = await req.text(); if (text.length > 1000) return no("too_big", 413);
    let d: unknown; try { d = JSON.parse(text); } catch { return no("bad", 400); } if (!d || typeof d !== "object") return no("bad", 400);
    const a = askedOf(d as Record<string, unknown>, lines.choices), { used: _, ...going } = a, at = Date.now(), note: AiNote = { at, ms: 0, going, player: "", lines: [], own: [], held: [], why: "" }; asked++; notes.unshift(note); notes.length = Math.min(notes.length, KEPT);
    const more = () => { note.ms = Date.now() - at; return openDesk(env, new URL(req.url)) ? { note } : {}; };
    try { const p = await plan(a, lines, ais, note); answered++; return json({ ...p, ...more() }, 200, cors); }
    catch (e) { note.why = reason(e); console.warn("narrator: the AI gave nothing:", e instanceof Error ? e.message.slice(0, 80) : ""); return json({ error: all.every(resting) ? "ai_rests" : "ai_busy", ...more() }, 503, cors); }
  } catch (e) {
    if (e instanceof Refuse) return no(e.code, e.status); console.error(e instanceof Error ? e.stack : e); return no("server", 500);
  }
}
