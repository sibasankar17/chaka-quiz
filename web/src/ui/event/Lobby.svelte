<!-- Before and between games: who plays, the start, and who is here already. -->
<script lang="ts">
  import { untrack } from "svelte";
  import look from "virtual:look";
  import { isEmpty } from "../../../../engine/round";
  import { N, W, fill, num, quiz } from "../../facts";
  import { canPlay, canRoll, clock, countdown, event, fact, myEntries, newTag, person, play, setPerson, TAGGED, visits, waiting } from "../../game/event.svelte";
  import { show } from "../../game/flow.svelte";
  import { anew } from "../../game/play.svelte";
  import { at, round, ui } from "../../game/state.svelte";
  import { ONLINE, calm } from "../../services/env";
  import { sounds } from "../../services/sound";
  import Way from "../parts/Way.svelte";
  import Field from "./Field.svelte";
  import Group from "./Group.svelte";
  import MyCard from "./MyCard.svelte";

  let name = $state(""), village = $state(""), was = "";
  const L = W.event.lobby, F = W.event.form, open = $derived(canPlay()), stage = $derived(open ? "open" : event.view?.state ?? "waiting"), wait = $derived(stage === "waiting"), may = $derived(wait || open);
  const me = $derived(person.now), asks = $derived(!me.name && may), mine = $derived(myEntries().length > 0), next = $derived(ONLINE && mine), left = $derived(countdown()), here = $derived(waiting()), told = $derived(fact()), begun = $derived(!isEmpty(round));
  /** Whoever cannot answer the first question finds the way right under it, without scrolling: it takes the place of the line about the game. */
  const lost = $derived(!!quiz.way && asks && !next && !visits(village));
  const says = $derived(asks ? next || lost ? "" : fill(L.sayForm, N) : wait ? L.sayWait : stage === "closed" ? ON_DRAW ? W.sun.lobby : L.sayClosed : "");

  /* ---------- the form: the group first, then a name that is already there ---------- */
  $effect.pre(() => { if (asks) untrack(() => { name = was || newTag(); was = ""; village = person.now.village; }); });
  function join(e: Event) {
    e.preventDefault(); const n = name.trim(), v = village.trim(); if (!n || ON_GROUPS && !v) return;
    (document.activeElement as HTMLElement | null)?.blur(); setPerson(n, v); sounds.bell(0, .16); scrollTo(0, 0); if (canPlay()) { sounds.call(.1); play(); }
  }
  function change() { was = me.name; setPerson("", me.village); }

  /* ---------- a second tap clears what was answered ---------- */
  let sure = $state(false), sureT = 0;
  function wipe() { clearTimeout(sureT); if (!sure) { sure = true; sureT = window.setTimeout(() => { sure = false; }, 3500); return; } sure = false; anew(); sounds.knock(); }

  /* ---------- the last ten seconds, and a sound when somebody has come ---------- */
  const last = $derived(left !== null && left <= 10000), sec = $derived(left === null ? 0 : Math.ceil(left / 1000));
  let digit: HTMLElement, known: readonly string[] | null = null;
  $effect(() => { if (last && sec && !calm) digit.animate([{ transform: "scale(1.35)" }, { transform: "none" }], { duration: 420, easing: "ease-out" }); });
  $effect(() => { const l = here.names, old = known; known = l; if (old && l.some(x => !old.includes(x))) untrack(() => { if (at("lobby") && !ui.gate) sounds.small(0, .06); }); });

  const LAMP = look.lamp ?? `<circle class="fl" cx="28" cy="26" r="16" fill="var(--lit)"/>`;
  /** Each lamp is a string that sounds. */
  function ring(e: Event, i: number) { const b = e.currentTarget as HTMLElement; sounds.note(i % 10, 0, .5); b.classList.remove("ring"); b.getBoundingClientRect(); b.classList.add("ring"); }
</script>

<section class={["view", { more1: asks && mine }]} id="lobby" hidden={!at("lobby")}>
  <div id="lobmine" hidden={!mine}>{#if mine}<MyCard />{/if}</div>
  <h1 id="lobh">{asks ? next ? L.another : ON_GROUPS && !visits(village) ? L.which : L.come : wait ? L.ready : open ? L.come : stage === "closed" ? L.closed : L.results}</h1>
  <div id="cd" role="timer" class={{ last }} hidden={left === null}><small>{L.until}</small><b id="cdt" bind:this={digit}>{left === null ? "" : last ? num(sec) : clock.left(left)}</b></div>
  <p id="lobsay" role="status" hidden={!says}>{says}</p>
  {#if lost}<Way />{/if}
  <form id="lobform" autocomplete="off" hidden={!asks} onsubmit={join}>
    {#if ON_GROUPS}<Group id="l" bind:value={village} />{/if}
    <label>{TAGGED ? F.tag : F.name}<Field id="lname" bind:value={name} tags /></label>
    <p id="lobnote">{F.seen}</p>
    <div class="center"><button class="big" id="lobjoin">{open ? L.start : L.join}</button></div>
  </form>
  {#if !lost && (asks || !may)}<Way visitor={visits(village)} />{/if}
  {#if asks && W.event.declare}<p class="declare">{W.event.declare}</p>{/if}
  <div id="lobme" hidden={!me.name || !may}><span><span id="lobname">{me.name}</span><small id="lobvill" hidden={!me.village}>{me.village}</small></span><button class="ghost" id="lobedit" onclick={change}>{W.common.change}</button></div>
  <div class="center">
    <button class="big" id="startbtn" hidden={!me.name || !canRoll()} onclick={() => { sounds.call(0); play(); }}>{begun ? L.resume : L.start}</button>
    <button class="big" id="lobboard" hidden={may} onclick={() => show("board")}>{L.board}</button>
    <button class="ghost" id="lobclear" hidden={!me.name || !open || !begun} onclick={wipe}>{sure ? L.wipeSure : L.wipe}</button>
  </div>
  <p id="lobcount" hidden={!here.n || asks}><b id="lobn">{num(here.n)}</b> {L.lit}</p>
  <div id="lamps" hidden={asks}>{#each here.names as x, i}<button data-i={i} class={{ you: x === me.name }} style:--w="-{i * 37 % 90 / 100}s" onclick={e => ring(e, i)}><svg viewBox="0 0 56 52" aria-hidden="true">{@html LAMP}</svg>{x}</button>{/each}</div>
  <div id="lobart" aria-hidden="true"></div>
  {#if told}<div id="fact"><b>{L.know}</b>{#key told.no}<p>{told.text}</p>{/key}</div>{/if}
</section>
