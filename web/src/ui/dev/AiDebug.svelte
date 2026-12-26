<script lang="ts">
  // What the AI narrator does, beside the game while it is being made. Only the dev server has it. For its own words the font of the system is enough.
  import { trace, type Step } from "../../game/ai.svelte";
  import { quiz } from "../../facts";

  const wide = matchMedia("(min-width:1520px)"); let open = $state(wide.matches);
  const w = quiz.words.lines, LINES: Record<string, readonly string[]> = { r: w.luck, wait: w.tease.wait, know: w.tease.know, fast: w.tease.fast };
  const words = (clip = "") => LINES[clip.replace(/\d/g, "")]?.[+clip.replace(/\D/g, "") - 1] ?? "", time = (t: number) => new Date(t).toLocaleTimeString("en-GB");
  const NAME: Record<Step["kind"], string> = { ask: "Asked", answer: "Answer", none: "No answer", ai: "AI chose", rules: "Rules chose" };
</script>

<aside class={{ open }}><button onclick={() => { open = !open; }}>AI log {open ? "✕" : trace.length}</button>
  {#if open}<ol>{#each trace as s (s)}<li class={s.kind}><b>{s.clip || s.kind !== "ai" ? NAME[s.kind] : "AI's own line"}{s.clip ? ` ${s.clip}` : ""}</b> <time>{time(s.at)}{s.note?.ms ? ` · ${(s.note.ms / 1000).toFixed(1)} s` : ""}{s.note?.tokens ? ` · ${s.note.tokens[0]} + ${s.note.tokens[1]} tokens` : ""}</time>
    {#if s.going}<p>{Object.entries(s.going).map(([k, v]) => `${k} ${v}`).join(" · ")}</p>{/if}
    {#if s.note?.player}<p><i>{s.note.player}</i></p>{/if}{#if s.note?.lines.length}<p>Praise next: {s.note.lines.join(" ")}</p>{/if}
    {#each s.note?.own ?? [] as o, i (i)}<p>Own line ready: {o}</p>{/each}{#if s.note?.held.length}<p class="held">Held back: {s.note.held.join(" · ")}</p>{/if}
    {#if s.note?.why || s.text || words(s.clip)}<p>{s.note?.why || s.text || words(s.clip)}</p>{/if}</li>
  {:else}<li>Nothing yet. It is asked once a question has been on show for a moment.</li>{/each}</ol>{/if}</aside>

<style>
  aside{position:fixed;left:0;top:64px;z-index:9999;font:13px/1.4 system-ui,sans-serif;color:#e8e6e3;max-width:100vw}
  aside.open{top:0;height:42vh;width:100vw;max-width:768px;box-sizing:border-box;background:#15181df2;border:1px solid #444;display:flex;flex-direction:column}
  @media(min-width:1520px){aside.open{height:100vh;width:370px}}      /* beside the game; else over its upper part, so that the answers stay free */
  button{all:unset;cursor:pointer;background:#15181d;color:#9fe29b;padding:6px 10px;font-weight:700;border-radius:0 8px 8px 0}
  ol{list-style:none;margin:0;padding:0 10px 10px;overflow:auto;flex:1}li{border-top:1px solid #3a3f47;padding:6px 0;overflow-wrap:anywhere}
  p{margin:2px 0}time{color:#9aa0a8}.ai b,.answer b{color:#9fe29b}.rules b{color:#f3cf7e}.none b,.held{color:#ff9d8f}.ask b{color:#8fc7ff}
</style>
