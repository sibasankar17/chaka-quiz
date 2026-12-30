<script lang="ts">
  // One big next step at a time: countdown or open, close, spin, reveal.
  import type { Desk, Spin } from "../../../engine/protocol";
  import { LIMITS } from "../../../engine/rules";
  import { letter, quiz } from "../facts";
  import { buzz } from "../services/env";
  import { T, entries, line, moment, when } from "./desk.svelte";
  import { saveList } from "./list";

  let { d }: { d: Desk } = $props();
  const SPINS = 5, DRAW_TIME = 8500;
  const language = new Intl.DisplayNames("en", { type: "language" }).of(quiz.page.lang);
  const s = $derived(d.state), n = $derived(d.spins.length);
  const can = $derived({
    open: (s === "waiting" || s === "closed") && !d.crossed, close: s === "open" || s === "revealed", reveal: (s === "open" || s === "closed") && d.count > 0,
    spin: ON_DRAW && s === "closed" && d.count > 0, unspin: ON_DRAW && s === "closed" && n > 0,
  });
  const next = $derived(s === "waiting" ? d.start ? "" : "open" : s === "open" ? "close" : s !== "closed" ? "" : !d.count ? d.crossed ? "" : "open" : can.spin && n < SPINS ? "spin" : "reveal");
  /** Somebody who had begun before the close can still send the answers, and it counts until something has been revealed. */
  const missing = $derived(s === "closed" && !d.crossed && d.started
    ? ` About ${d.started} ${d.started === 1 ? "person has" : "people have"} started but not sent their ${T.one}. It still counts until ${ON_DRAW ? "the first spin" : "the reveal"}.` : "");
  const hint = $derived((s === "waiting" ? d.start ? "The countdown is running." : "Next: start the countdown or open the quiz."
    : s === "open" ? "Next: close it when everybody has finished."
    : s === "revealed" ? "Finished. Reset the quiz to play again."
    : !d.count ? d.crossed ? `No ${T.one} is left. Reset the quiz to play again.` : `No ${T.one} has come in. Wait a little, or open the quiz again.`
    : ON_DRAW && next === "spin" ? `Next: spin ${T.draw} (${n} of about ${SPINS}).` : "Next: reveal the winners.") + missing + (d.key ? "" : " No answer key is set, so right answers get no points."));

  const press = (what: "open" | "close" | "reveal") => line.twice(what, seen => line.act(what, {}, seen));

  /* ---------- the draw: every phone shows it together, so the next spin waits until it has stopped ---------- */
  let turning = $state(false), auto = $state(false), rows = 0;
  /** Time to read out what was drawn, before the next spin of a row. */
  const READ_OUT = 5000;
  async function spin() {
    turning = true; const ok = await line.act("spin", { n }), last = line.data?.spins.at(-1);
    if (ok && last) { buzz(80); line.say(`Spinning… it will land on ${last.q + 1}-${letter(last.a)} (${entries(last.hits)})`); }
    setTimeout(() => { turning = false; }, ok ? DRAW_TIME : 800); return ok;
  }
  /** All spins in a row, until there are enough, somebody stops them, or the quiz is no longer closed. */
  async function row() {
    if (auto) { rows++; auto = false; line.say("No more spins by themselves."); return; }
    const mine = ++rows; auto = true;                     // a row that was stopped never goes on beside a new one
    while (mine === rows && can.spin && n < SPINS) { if (!await spin() || n >= SPINS) break; await new Promise(r => setTimeout(r, DRAW_TIME + READ_OUT)); }
    if (mine === rows) auto = false;
  }
  $effect(() => () => { rows++; });
  const unspin = () => line.twice("unspin", async seen => { if (await line.act("unspin", { n: seen.spins }, seen)) line.say("The last spin is taken back."); });

  /* ---------- reset: the list as it is at this moment is saved first ---------- */
  const reset = () => line.twice("reset", async seen => {
    if (!await line.look()) { if (line.data) line.say("No connection to the quiz server. Nothing was deleted."); return; }
    const all = line.data?.entries ?? []; if (all.length) saveList(all);
    if (await line.act("reset", { confirm: "DELETE ALL" }, seen)) line.say(all.length ? `Reset. ${entries(all.length)} deleted, the list was downloaded first.` : "Reset. The quiz is not open.");
  }, d.count ? `Tap again: delete ${entries(d.count)}` : "Tap again to reset");

  /* ---------- countdown ---------- */
  let now = $state(line.now()), day = $state(""), asked = 0;
  $effect(() => { if (!d.start) return; const t = setInterval(tick, 250); tick(); return () => clearInterval(t); });
  function tick() {
    now = line.now();       // at zero the server opens the quiz by itself; this page only looks whether it has
    if (d.start && d.start - now < -1200 && Date.now() - asked > 4000) { asked = Date.now(); void line.look(); }
  }
  const two = (x: number) => String(x).padStart(2, "0");
  const left = $derived.by(() => { const x = Math.max(0, Math.ceil(((d.start ?? 0) - now) / 1000)); return `${x >= 86400 ? Math.floor(x / 86400) + " d " : ""}${two(Math.floor(x / 3600) % 24)}:${two(Math.floor(x / 60) % 60)}:${two(x % 60)}`; });
  const count = (minutes: number) => line.act("countdown", { at: line.now() + minutes * 60000 });
  function pick() { const at = moment(day); if (at) void line.act("countdown", { at }); else line.say("Pick the day and time first."); }

  /* ---------- what was drawn and who won, to read out ---------- */
  const ask = (x: Spin) => quiz.questions[x.q].ask, answer = (x: Spin) => quiz.questions[x.q].options["ABCD".indexOf(x.a)];
  const won = $derived(s === "revealed" ? d.top ?? [] : []);

  let note = $state(""), noteField: HTMLInputElement;
  const ready = $derived(quiz.event.notes[s] ?? []);
  /** A ready message goes into the field, where it can still be changed; only Send sends it. */
  function put(text: string) { note = text; noteField.scrollLeft = 0; buzz(20); }
  async function tell(e: SubmitEvent) { e.preventDefault(); if (await line.act("note", { text: note })) { note = ""; line.say(`Sent to ${line.data?.screens ?? 0} ${line.data?.screens === 1 ? "phone" : "phones"}.`); } }
</script>

{#snippet step(what: "open" | "close" | "reveal", text: string)}
  <button data-do={what} hidden={!can[what]} class={{ go: next === what, sure: line.is(what) }} onclick={() => press(what)}>{line.label(what, text)}</button>
{/snippet}

<div class="card"><p id="hint">{hint}</p>
  <div class="grid acts">
    {@render step("open", s === "closed" ? "Open again" : "Open the quiz")}
    {@render step("close", s === "revealed" ? "Close again" : "Close the quiz")}
    {#if ON_DRAW}
      <button id="spin" hidden={!can.spin} disabled={turning || auto} class={{ go: next === "spin" }} onclick={spin}>Spin {T.draw}</button>
      <button id="spinall" hidden={!can.spin || n >= SPINS && !auto} disabled={turning && !auto} class={{ sure: auto }} onclick={row}>{auto ? `Stop after this one (${n} of ${SPINS})` : n ? `Spin the other ${SPINS - n} by themselves` : `Spin all ${SPINS} by themselves`}</button>
      <button id="unspin" hidden={!can.unspin} disabled={turning || auto} class={{ sure: line.is("unspin") }} onclick={unspin}>{line.label("unspin", "Undo last spin")}</button>
    {/if}
    {@render step("reveal", next === "reveal" ? "Reveal the winners" : "Reveal winners")}
  </div></div>

{#if won.length}
  <div class="card" id="won"><h2>Winners</h2>
    <ol class="list">{#each won as w (w.id)}<li class={{ first: w.rank === 1 }}><b class="rank">{w.rank}</b><span>{w.name}{#if ON_GROUPS}<small>{w.village}</small>{/if}</span><b>{w.score}</b></li>{/each}</ol>
    {#if ON_GROUPS && d.awards?.cup}<p class="under"><b>Village cup:</b> {d.awards.cup.village}, {d.awards.cup.avg} points on average ({entries(d.awards.cup.n)})</p>{/if}
    {#if ON_GROUPS && d.awards?.twins}<p class="under"><b>Most alike:</b> {d.awards.twins.who.map(w => `${w.name} (${w.village})`).join(" and ")}, {d.awards.twins.same} answers the same</p>{/if}</div>
{/if}
{#if ON_DRAW && n}
  <div class="card" id="drawn"><h2>Drawn so far</h2>
    <ol class="list">{#each [...d.spins].reverse() as x, i (n - i)}<li><b class="rank">{x.q + 1}-{letter(x.a)}</b><span>{answer(x)}<small>{ask(x)}</small></span><b>{entries(x.hits)}</b></li>{/each}</ol></div>
{/if}

<div class="card" id="cdcard" hidden={s !== "waiting"}><h2>Countdown</h2>
  <p id="cdnow">{#if d.start}The quiz opens by itself in <b>{left}</b> <small>{when(d.start)}</small>{:else}Every phone counts down, and the quiz opens by itself at zero.{/if}</p>
  <div class="grid" id="cdset" hidden={!!d.start}>
    {#each [1, 5, 10, 30] as m (m)}<button data-min={m} onclick={() => count(m)}>{m} min</button>{/each}
    <label class="wide">Or pick the day and time<input type="datetime-local" id="cdat" bind:value={day}></label><button id="cdgo" class="wide" onclick={pick}>Start countdown</button></div>
  <button id="cdstop" class={["danger all", line.is("stop") && "sure"]} hidden={!d.start} onclick={() => line.twice("stop", seen => line.act("stop_countdown", {}, seen))}>{line.label("stop", "Stop countdown")}</button></div>

<form class="card" id="noteform" onsubmit={tell}><h2>Message to every phone</h2><p>Shows at the top of every open game for 12 seconds. Write it in {language}{ready.length ? ", or tap a ready one" : ""}.</p>
  {#if ready.length}<div id="ready">{#each ready as t (t)}<button type="button" aria-pressed={note === t} onclick={() => put(t)}>{t}</button>{/each}</div>{/if}
  <div class="row"><input id="note" bind:this={noteField} maxlength={LIMITS.note} required aria-label="Message" bind:value={note}><button>Send</button></div></form>

<div class="quiet"><button id="reset" class={["danger all", line.is("reset") && "sure"]} onclick={reset}>{line.label("reset", "Reset the quiz")}</button>
  <p>For a new round. It deletes every {T.one}; the list is downloaded first.{ON_GROUPS ? " Your villages stay." : ""}</p></div>
