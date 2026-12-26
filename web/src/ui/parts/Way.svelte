<!-- The way to another page, if the quiz names one. -->
<script lang="ts">
  import { quiz } from "../../facts";

  let { visitor = false }: { visitor?: boolean } = $props();
  const text = $derived(visitor && quiz.way?.visitor || quiz.way?.text);
</script>

{#if quiz.way}<a class="way" href={quiz.way.href}><span>{#each text as t}<span>{t}</span>{/each}</span></a>{/if}
