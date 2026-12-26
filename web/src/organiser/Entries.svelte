<script lang="ts">
  import type { Desk, DeskEntry } from "../../../engine/protocol";
  import { T, Up, line } from "./desk.svelte";
  import { saveList } from "./list";

  let { d }: { d: Desk } = $props();
  const MOST = 200;                   // a phone need not draw a thousand rows: the rest is found by typing
  let find = $state("");
  const wanted = $derived(find.trim().toLowerCase());
  const found = $derived(d.entries.filter(e => !wanted || [e.id, e.name, e.village].join(" ").toLowerCase().includes(wanted)));
  const about = (e: DeskEntry) => {
    const empty = e.answers.split("-").length - 1;
    return [e.village, e.visitor ? "a visitor, not in the contest" : e.guest ? "came late, a guest" : "", empty ? `${empty} empty` : "", e.id].filter(Boolean).join(" · ");
  };
  const edit = (e: DeskEntry) => { line.editing = { title: "Edit " + e.id, name: e.name, village: e.village, which: { id: e.id }, seen: line.seen }; };
</script>

<div class="card"><div class="row between"><h2>{Up(T.many)}</h2><button id="csv" onclick={() => saveList(d.entries)}>Download list</button></div>
  <input id="find" placeholder={ON_GROUPS ? "Find a name, village or number" : "Find a name or number"} aria-label="Find" bind:value={find}>
  <ul class="list" id="rows">
    {#each found.slice(0, MOST) as e (e.id)}
      <li><b class="rank">{e.guest ? "–" : e.rank}</b><span>{e.name}<small>{about(e)}</small></span>{#if !e.guest}<b>{e.score}</b>{/if}<button data-e={e.id} aria-label="Edit {e.name}" onclick={() => edit(e)}>Edit</button></li>
    {:else}<li><span>{wanted ? "Nobody found." : `No ${T.many} yet.`}</span></li>{/each}
  </ul>
  {#if found.length > MOST}<p class="under">{found.length - MOST} more. Type a name to find them.</p>{/if}</div>
