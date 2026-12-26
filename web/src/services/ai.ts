// The AI has an address of its own. A request here is on its own: it never goes over the line to the event, and nothing waits for it.
import type { AiLog, AiNote, Asked, Plan } from "../../../engine/narrate";
import { SERVER } from "./env";

/** `never`: this server has no AI. `busy`: worth another try soon. Without a plan: not now. `note`: only in development. */
export interface Answer { plan?: Plan; never?: boolean; busy?: boolean; note?: AiNote }
export async function askAi(a: Asked): Promise<Answer> {
  try {
    const r = await fetch(SERVER + "/ai", { method: "POST", headers: { "content-type": "text/plain" }, body: JSON.stringify(a), signal: AbortSignal.timeout(16000), priority: "low" });
    const d = await r.json() as Plan & { error?: string }; return r.ok ? { plan: d, note: d.note } : { never: r.status === 404, busy: d.error === "ai_busy", note: d.note };
  } catch { return {}; }
}
/** For the organiser. Null: no answer, or not signed in. */
export async function aiLog(pass: string, mark = ""): Promise<AiLog | null> {
  try { const r = await fetch(SERVER + "/ai/log", { method: "POST", headers: { "content-type": "text/plain" }, body: JSON.stringify({ pass, mark }), signal: AbortSignal.timeout(8000) }); return r.ok ? await r.json() as AiLog : null; } catch { return null; }
}
/** The same, live: only a server in development keeps the line open. Ends when the line breaks or `stop` says so. */
export async function aiLive(pass: string, news: (l: AiLog) => void, stop: AbortSignal): Promise<void> {
  try {
    const r = await fetch(SERVER + "/ai/log", { method: "POST", headers: { "content-type": "text/plain" }, body: JSON.stringify({ pass, live: true }), signal: stop }); if (!r.ok || !r.body) return;
    const from = r.body.pipeThrough(new TextDecoderStream()).getReader(); let rest = "";
    for (;;) { const { done, value } = await from.read(); if (done) return; const rows = (rest + value).split("\n"); rest = rows.pop()!; for (const row of rows) if (row) news(JSON.parse(row) as AiLog); }
  } catch { /* the caller tries again */ }
}
