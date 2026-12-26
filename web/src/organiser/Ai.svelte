<script lang="ts">
  // What the AI narrator has been asked and what it said. Only to look at: the game goes by the rules, whatever stands here.
  // Every look is a request to Cloudflare, so it is off until somebody wants it, and goes off by itself. In development nothing is paid for: there it is on at once and live.
  import { untrack } from "svelte";
  import type { AiLog, AiNote } from "../../../engine/narrate";
  import { aiLive, aiLog } from "../services/ai";
  import { SERVER } from "../services/env";
  import { line, when } from "./desk.svelte";

  const EVERY = 10000, AT_MOST = 600000;
  let on = $state(line.dev), log = $state.raw<AiLog | null>(null), lost = $state(false);
  async function look() { if (document.hidden || !line.pass || !SERVER) return; const l = await aiLog(line.pass, log?.mark); lost = !l; if (l) log = { ...l, notes: l.notes ?? log?.notes ?? [] }; }
  async function live(stop: AbortSignal) { while (!stop.aborted) { await aiLive(line.pass, l => { lost = false; log = { ...l, notes: l.notes ?? [] }; }, stop); if (stop.aborted) return; lost = true; await new Promise(go => setTimeout(go, 1000)); } }
  $effect(() => { if (line.dev) on = true; });
  $effect(() => { if (!on) return; if (line.dev) { const stop = new AbortController(); untrack(() => void live(stop.signal)); return () => stop.abort(); } untrack(() => void look());      // what a look brings must not start the next one
     const t = setInterval(look, EVERY), end = setTimeout(() => { on = false; }, AT_MOST); return () => { clearInterval(t); clearTimeout(end); }; });
  async function choose(name: string) { if (line.data?.ai?.now !== name && await line.act("ai", { name })) line.say(name === "off" ? "The rules narrate alone." : `${name} helps the narrator${line.data!.ai!.all.length > 1 ? ". If it is busy, the other one does" : ""}.`); }
  const time = (t: number) => when(t).split(", ").pop(), rest = $derived(log ? Math.ceil((log.rest - log.now) / 1000) : 0);
  /** The numbers that it was told, in words. What is nothing is left out. */
  const told = ({ going: g }: AiNote) => [...(g.id ? ["player " + g.id] : []), `${g.done} of ${g.of}`, ...(g.lately ? [`${g.lately} s a question${g.lately === g.seconds ? "" : `, on average ${g.seconds} s`}`] : []), ...([["stories", "stories"], ["left", "left halfway"], ["skips", "skipped"], ["changes", "changed"], ["guesses", "guesses taken"], ["hurries", "rushes"], ["chances", "left to chance"], ["second", "thought again"], ["minutes", "min"]] as const).filter(([k]) => g[k]).map(([k, what]) => `${g[k]} ${what}`)].join(" · ");
</script>

<div class="card" id="ai"><div class="row between"><h2>AI narrator</h2><button id="ailog" role="switch" aria-checked={on} onclick={() => { on = !on; }}>Log: {on ? line.dev ? "live" : "on" : "off"}</button></div>
  {#if line.data?.ai?.all.length}<div class="pick" role="radiogroup" aria-label="Who helps the narrator">{#each [...line.data.ai.all, "off"] as name (name)}
    <button role="radio" aria-checked={line.data.ai.now === name} onclick={() => choose(name)}>{name === "off" ? "Off" : name}</button>{/each}</div>{/if}
  {#if !on && !log}<p class="under">Switch the log on to see what the AI is asked and what it says. While it is off, nothing is fetched. It goes off by itself after ten minutes.</p>
  {:else if !log}<p class="under">{lost ? "The log does not come. It is tried again." : "Looking …"}</p>
  {:else if !log.key}<p class="under">No AI on the server has a key. The narrator goes by the rules alone.</p>
  {:else}
    <p class="under">{log.asked} asked · {log.answered} answered{rest > 0 ? ` · resting ${rest} s, the rules go on` : ""}{!on ? " · stopped" : lost ? " · no signal" : ""}</p>
    <ul class="list">{#each log.notes as n (n.at + "/" + n.ms + told(n))}<li><span>
      {#if n.why}<b class="no">{n.why[0].toUpperCase() + n.why.slice(1)}. The rules went on.</b>{:else}<b>{n.by ? n.by + ": " : ""}{n.player || "–"}{n.ms ? "" : " · thinking …"}</b>{/if}
      <small>{time(n.at)}{n.ms ? ` · ${(n.ms / 1000).toFixed(1)} s` : ""}{n.tokens ? ` · ${n.tokens[0]} + ${n.tokens[1]} tokens` : ""} · {told(n)}</small>
      {#each n.own as o, i (i)}<q>{o}</q>{/each}{#if n.held.length}<small class="no">Held back, not shown: {n.held.join(" · ")}</small>{/if}
      {#if n.lines.length}<small>Praise: {n.lines.join(" ")}</small>{/if}</span></li>
    {:else}<li><span>Nobody has played since the server began.</span></li>{/each}</ul>
    <p class="under">The last 40 questions, without names. They are not stored: after a pause the list begins anew.</p>
  {/if}</div>
