import type { EventServer } from "./event";

/** ANSWER_KEY (one letter per question, only for a quiz with secret answers) and ADMIN_TOTP (the setup key of the organiser's authenticator app, from `npm run quiz -- totp`) are
 *  secrets, set only in the Cloudflare dashboard. For a quiz with the option `ai`: AI (in wrangler.jsonc) lists providers by name, each
 *  with an address in the style of OpenAI, up to "/v1" or whatever stands before "/chat/completions", its model, and the name of the secret that holds its key. The organiser
 *  chooses among those that have a key; the first is taken until then. Without any the narrator goes by the rules. OPEN_DESK=1 is only for a server in development: its organiser page is signed in at once. */
export interface Env { GAME: DurableObjectNamespace<EventServer>; ORIGINS?: string; ANSWER_KEY?: string; ADMIN_TOTP?: string; OPEN_DESK?: string; AI?: Readonly<Record<string, { url: string; model: string; key: string }>> }

/** Only "1", and only if the request came to an address of one's own network: a server deployed on Cloudflare is never reached by one. */
export const openDesk = (env: Env, url: URL) => env.OPEN_DESK === "1" && /^(localhost|(127|10|192\.168|172\.(1[6-9]|2\d|3[01]))(\.\d+){2,3})$/.test(url.hostname);

export const json = (data: unknown, status = 200, more: Record<string, string> = {}) => new Response(JSON.stringify(data), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", ...more },
});

/** An AI that can be asked: it is in the settings and its key is there. */
export interface Ai { name: string; url: string; model: string; key: string }
export const aisOf = (env: Env): Ai[] => Object.entries(env.AI ?? {}).map(([name, a]) => ({ name, model: a.model, url: a.url.replace(/\/+$/, "") + "/chat/completions", key: String((env as unknown as Record<string, unknown>)[a.key] ?? "") })).filter(a => a.key);
/** The organiser's choice when the narrator is to go by the rules alone. */
export const AI_OFF = "off";
/** What was chosen, as far as it still exists; else the first. */
export const chosenAi = (all: readonly Ai[], name: string | undefined) => name === AI_OFF ? AI_OFF : all.find(a => a.name === name)?.name ?? all[0]?.name ?? AI_OFF;
