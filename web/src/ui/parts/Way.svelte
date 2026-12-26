<!-- The way to another page, if the quiz names one. -->
<script lang="ts">
  import { quiz } from "../../facts";
</script>

{#if quiz.way}<a class="way" href={quiz.way.href}><span>{#each quiz.way.text as t}<span>{t}</span>{/each}</span></a>{/if}
