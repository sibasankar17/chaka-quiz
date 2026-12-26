<script lang="ts">
  import { onMount, tick } from "svelte";
  import type { Voice } from "../../../engine/quiz";
  import type { Mark, Review, ReviewChange, ReviewClip, ReviewLine } from "../../../engine/review";
  import { quiz } from "../handed";

  const NAMES = { f: "Female", m: "Male" } as const, BOTH: readonly Voice[] = ["f", "m"];
  const SHOW = { all: "All", open: "To check", again: "Again", missing: "No recording", good: "Good", note: "Notes" } as const; type Show = keyof typeof SHOW;
  const KINDS: readonly (readonly [RegExp, string])[] = [[/^\d+$/, "Stories"], [/^note\d/, "Messages from the organiser"], [/^fact\d/, "Waiting screen"], [/^e\d[nm]\d/, "How many others"], [/./, "During the game"]];
  const kindOf = (name: string) => KINDS.findIndex(([r]) => r.test(name)), order = [0, 4, 3, 1, 2];

  let lines = $state<ReviewLine[]>([]), all = $state<Omit<Review, "lines">>({ narrators: [], ways: [] }), busy = $state(""), sample = $state(""), trouble = $state(""), who = $state<"both" | Voice>("both"), show = $state<Show>("all"), names = $state<string[]>([]);
  let now = $state<string | null>(null), onward = $state(false), copied = $state(false);
  const speakers = $derived(who === "both" ? BOTH : [who]), clips = (l: ReviewLine) => speakers.filter(v => v in l.clips).map(v => l.clips[v]);
  const is: Record<Show, (l: ReviewLine) => boolean> = {
    all: () => true, open: l => clips(l).some(c => c && !c.mark), again: l => clips(l).some(c => c?.mark === "again"),
    missing: l => clips(l).some(c => !c), good: l => clips(l).every(c => c?.mark === "good"), note: l => !!l.note };
  // a line stays where it is while it is being marked; choosing a button above makes the list anew
  const pick = (s: Show) => { stop(); trouble = ""; show = s; names = lines.filter(is[s]).map(l => l.name); }, listed = $derived(new Set(names));
  const groups = $derived(order.map(k => ({ title: KINDS[k][1], lines: lines.filter(l => listed.has(l.name) && kindOf(l.name) === k) })).filter(g => g.lines.length));
  const queue = $derived(groups.flatMap(g => g.lines).flatMap(l => speakers.filter(v => l.clips[v]).map(v => `${v}/${l.name}`)));
  const rows = (l: ReviewLine) => speakers.filter(v => v in l.clips).map(v => ({ v, c: l.clips[v], clip: `${v}/${l.name}` }));
  const redo = $derived(lines.filter(l => is.again(l) || is.missing(l)).map(l => l.name).join(" "));

  /** Which voice the game has now: the one that most lines are in. */
  const cast = (v: Voice) => { const n = new Map<string, number>(); for (const l of lines) { const w = l.clips[v]?.narrator; if (w) n.set(w, (n.get(w) ?? 0) + 1); } return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null; };
  const chosen = $derived({ f: cast("f"), m: cast("m") });

  const people = (v: Voice) => all.narrators.filter(n => n.speaker === v).map(n => ({ n, takes: all.ways.map(w => ({ w, id: `${n.name}/${sample}.${w}` })) }));

  const sound = new Audio();
  function stop() { sound.pause(); now = null; onward = false; }
  function play(clip: string, on = false) {
    const c = lines.find(l => l.name === clip.slice(2))?.clips[clip[0] as Voice]; if (!c) return; start(clip, `voice/${clip}.mp3?v=${c.of}`); onward = on;
    if (on) void tick().then(() => document.getElementById("l-" + clip.slice(2))?.scrollIntoView({ block: "center", behavior: "smooth" }));
  }
  function start(clip: string, src: string) {
    now = clip; onward = false; trouble = ""; sound.src = src; sound.play().catch((e: unknown) => { if (e instanceof DOMException && e.name === "AbortError") return; trouble = `${clip} cannot be played.`; stop(); });
  }
  sound.onended = () => { const next = onward && now ? queue[queue.indexOf(now) + 1] : undefined; if (next) play(next, true); else stop(); };

  async function send(c: ReviewChange) {
    try { const r = await fetch("voices.json", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(c) }), a = await r.json() as Review & { error?: string }; trouble = r.ok ? "" : a.error ?? "Not saved."; return r.ok ? a : null; }
    catch { trouble = "Not saved. Is the dev server running?"; return null; }
  }
  function take(r: Review) { const { lines: l, ...rest } = r; lines = l; all = rest; }
  /** Something that changes the recordings, or takes a while. */
  async function act(what: string, c: ReviewChange) { if (busy) return null; stop(); busy = what; const r = await send(c); if (r) take(r); busy = ""; return r; }
  async function other(clip: string, c: ReviewClip) { const way = all.ways[(all.ways.indexOf(c.way ?? "") + 1) % all.ways.length]; if (await act(clip, { clip, way })) play(clip); }
  async function mark(clip: string, c: ReviewClip, m: Mark) { const before = c.mark; c.mark = before === m ? null : m; if (!await send({ clip, of: c.of, mark: c.mark })) c.mark = before; }
  function copy(e: MouseEvent) { const box = (e.currentTarget as HTMLElement).parentElement?.querySelector("input"); box?.select(); copied = document.execCommand("copy"); }      // the clipboard API is not there on http
  onMount(async () => { try { const r = await fetch("voices.json"); if (!r.ok) throw Error(); take(await r.json() as Review); sample = lines.find(l => /^\d+$/.test(l.name))?.name ?? lines[0]?.name ?? ""; pick("all"); } catch { trouble = "The list cannot be read. This page works on the dev server only."; } });
</script>

<main id="voices">
  <header id="top"><p class="now">Voices · {quiz.title}</p>
    <div class="picks" id="show">{#each Object.entries(SHOW) as [s, title] (s)}<button aria-pressed={show === s} onclick={() => pick(s as Show)}>{title} <b>{lines.filter(is[s as Show]).length}</b></button>{/each}</div>
    <div class="picks" id="who">{#each [["both", "Both voices"], ["f", "Female"], ["m", "Male"]] as [w, title] (w)}<button aria-pressed={who === w} onclick={() => { who = w as typeof who; pick(show); }}>{title}</button>{/each}
      <button class="go" id="through" disabled={!queue.length} onclick={() => onward ? stop() : play(queue[0], true)}>{onward ? "Stop" : "Play this list"}</button></div>
    {#if trouble}<p id="trouble" role="alert">{trouble}</p>{/if}</header>

  {#if all.narrators.length}<section class="card" id="chooser"><h2>Voices of the game</h2><p>Listen to the same sentence in every voice, then tap “Use”. The whole game changes to that voice.</p>
    <select id="sample" aria-label="Sentence" bind:value={sample}>{#each lines as l (l.name)}<option value={l.name}>{l.name} · {l.text}</option>{/each}</select>
    {#each BOTH as v (v)}<h3>{v === "f" ? "Women" : "Men"}</h3><ul class="list">{#each people(v) as { n, takes } (n.name)}<li class={{ mine: chosen[v] === n.name }}>
      <p class="who"><b>{n.name}</b> <span>{n.about}</span></p>
      <div class="clip">{#each takes as { w, id } (w)}<button class="play" aria-label="{now === id ? 'Stop' : 'Play'} {n.name}, {w}" onclick={() => now === id ? stop() : start(id, `takes/${id}.mp3`)}><svg viewBox="0 0 20 20" aria-hidden="true"><path d={now === id ? "M4 4h12v12H4z" : "M5 3l12 7-12 7z"} /></svg>{w}</button>{/each}
        <button class="use" aria-pressed={chosen[v] === n.name} disabled={!!busy || chosen[v] === n.name} onclick={() => act(n.name, { narrator: n.name })}>{busy === n.name ? "…" : chosen[v] === n.name ? "In the game" : "Use"}</button></div></li>{/each}</ul>{/each}</section>{/if}

  {#if redo}<section class="card"><h2>For the notebook</h2><p>Marked “Again” or without a recording. Paste the names into <b>only</b> in step 3.</p>
    <div class="row"><input id="redo" readonly aria-label="Names for the notebook" value={redo} onfocus={e => e.currentTarget.select()}><button onclick={copy}>{copied ? "Copied" : "Copy"}</button></div></section>{/if}

  {#each groups as g (g.title)}<section class="card"><h2>{g.title} <small>{g.lines.length}</small></h2>
    <ul class="list">{#each g.lines as l (l.name)}<li id="l-{l.name}" class={{ on: now?.slice(2) === l.name }}>
      <p class="words"><b class="rank">{l.name}</b><span lang={quiz.page.lang}>{l.text}{#if l.shown}<small>On the screen: {l.shown}</small>{/if}</span></p>
      {#each rows(l) as { v, c, clip } (v)}<div class="clip">
        {#if c}<button class="play" aria-label="{now === clip ? 'Stop' : 'Play'} {l.name}, {NAMES[v]}" onclick={() => now === clip ? stop() : play(clip)}><svg viewBox="0 0 20 20" aria-hidden="true"><path d={now === clip ? "M4 4h12v12H4z" : "M5 3l12 7-12 7z"} /></svg>{NAMES[v]}</button>
          <button class="good" aria-pressed={c.mark === "good"} onclick={() => mark(clip, c, "good")}>Good</button><button class="again" aria-pressed={c.mark === "again"} onclick={() => mark(clip, c, "again")}>Again</button>{#if c.way && all.ways.length > 1}<button class="way" disabled={!!busy} title="Take the other version" onclick={() => other(clip, c)}>{c.way} ⇄</button>{/if}
        {:else}<span class="none">{NAMES[v]}: no recording yet</span>{/if}</div>{/each}
      <input class="note" maxlength="300" placeholder="Note: what should change?" aria-label="Note for {l.name}" bind:value={l.note} onchange={() => send({ line: l.name, note: l.note })}>
    </li>{/each}</ul></section>{:else}{#if lines.length}<section class="card">Nothing here.</section>{/if}{/each}
</main>
