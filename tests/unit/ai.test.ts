// POST /ai with made-up providers: one that is busy, silent, talks nonsense or refuses the key, and a quiz that is not open.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { choicesOf, limitsOf } from "../../engine/narrate";
import { ENGLISH } from "../../engine/words";
import type { Env } from "../../server/src/http";

const praise = Object.fromEntries(Array.from({ length: 8 }, (_, i) => ["a" + (i + 1), "Well done " + i]));
const lines = { lang: "en", title: "Test", choices: choicesOf(ENGLISH, praise), limits: limitsOf(["abcdefghijklmnopqrstuvwxyz AGRWY!,.’"], ["The river Nile"], ENGLISH.lines.never) };
const body = { done: 9, of: 24, seconds: 15, lately: 15, stories: 3, left: 0, skips: 0, changes: 0, guesses: 0, hurries: 0, chances: 0, id: "", pace: [], minutes: 0, second: 0, used: [] };
const plan = () => new Response(JSON.stringify({ choices: [{ message: { content: '{"praise":["a","b"],"own":["Good hands, steady heart!"]}' } }] }));
const silent = (signal: AbortSignal) => new Promise<Response>((_, no) => signal.addEventListener("abort", () => no(signal.reason as Error)));

type Says = (signal: AbortSignal) => Response | Promise<Response>;
let event: { ai: string; open: boolean }, asked: string[], says: Record<string, Says>, answerAi: typeof import("../../server/src/narrator").answerAi;
/** What the server says to one phone. */
async function ask(names = ["One", "Two"]) {
  const env = { GAME: { idFromName: () => 0, get: () => ({ fetch: () => Promise.resolve(new Response(JSON.stringify(event))) }) }, KEY: "made-up", AI: Object.fromEntries(names.map(n => [n, { url: `https://${n}.test/v1`, model: "m", key: "KEY" }])) } as unknown as Env;
  const r = await answerAi(new Request("https://quiz.test/ai", { method: "POST", body: JSON.stringify(body) }), env, lines, {}), d = await r.json() as { error?: string; own?: string[] };
  return { status: r.status, error: d.error, own: d.own };
}
beforeEach(async () => {
  event = { ai: "One", open: true }; asked = []; says = { one: plan, two: plan }; vi.spyOn(console, "warn").mockImplementation(() => {});
  const timeout = AbortSignal.timeout.bind(AbortSignal); vi.spyOn(AbortSignal, "timeout").mockImplementation(ms => timeout(ms / 100));      // nobody waits for real
  vi.stubGlobal("fetch", (url: string, o: { signal: AbortSignal }) => { const who = new URL(url).hostname.split(".")[0]!; asked.push(who); return Promise.resolve(says[who]!(o.signal)); });
  vi.resetModules(); ({ answerAi } = await import("../../server/src/narrator"));      // it remembers who rests
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it("the chosen one answers, the other is not asked", async () => { expect(await ask()).toMatchObject({ status: 200, own: ["Good hands, steady heart!"] }); expect(asked).toEqual(["one"]); });
it("while the quiz is not open no AI is asked, so nothing is paid for", async () => { event.open = false; expect(await ask()).toMatchObject({ status: 503, error: "not_open" }); expect(asked).toEqual([]); });
it("switched off by the organiser: none is asked", async () => { event.ai = "off"; expect(await ask()).toMatchObject({ status: 503, error: "ai_off" }); expect(asked).toEqual([]); });
it("busy: the next one is asked", async () => { says.one = () => new Response("", { status: 503 }); expect((await ask()).status).toBe(200); expect(asked).toEqual(["one", "two"]); });
it("silent: the next one is asked in time, and the silent one is left alone for a while", async () => {
  says.one = silent; expect((await ask()).status).toBe(200); expect(asked).toEqual(["one", "two"]); expect((await ask()).status).toBe(200); expect(asked).toEqual(["one", "two", "two"]);
});
it("silent in the middle of its answer: the next one is asked too", async () => {
  says.one = signal => new Response(new ReadableStream({ start(c) { signal.addEventListener("abort", () => c.error(signal.reason)); } })); expect((await ask()).status).toBe(200); expect(asked).toEqual(["one", "two"]);
});
it("no network to it: the next one is asked", async () => { says.one = () => Promise.reject(new TypeError("fetch failed")); expect((await ask()).status).toBe(200); expect(asked).toEqual(["one", "two"]); });
it("a key that is refused: not asked again for a while", async () => { says.one = () => new Response("", { status: 401 }); await ask(); await ask(); expect(asked).toEqual(["one", "two", "two"]); });
it("nobody answers: the phone hears it, and its rules go on", async () => { says.one = says.two = silent; expect((await ask()).status).toBe(503); expect((await ask()).error).toBe("ai_rests"); });
it("a single one that is silent once is asked again the next time", async () => { says.one = silent; expect(await ask(["One"])).toMatchObject({ status: 503, error: "ai_busy" }); says.one = plan; expect((await ask(["One"])).status).toBe(200); });
it("nonsense instead of JSON is no plan", async () => { says.one = () => new Response(JSON.stringify({ choices: [{ message: { content: "Hello!" } }] })); expect((await ask()).status).toBe(503); });
it("without a key there is no AI", async () => { expect(await ask([])).toMatchObject({ status: 404, error: "no_ai" }); });
