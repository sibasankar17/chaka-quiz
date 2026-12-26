<!-- The group of whoever plays: written or chosen. A visitor has none to say, and may still turn out not to be one. -->
<script lang="ts">
  import { W } from "../../facts";
  import { groups, visits } from "../../game/event.svelte";
  import Chips from "./Chips.svelte";
  import Field from "./Field.svelte";

  let { id, value = $bindable() }: { id: string; value: string } = $props();
  const F = W.event.form;
</script>

{#if visits(value)}<p class="visits">{F.visitor}<button type="button" class="ghost" id="{id}novisit" onclick={() => { value = ""; }}>{W.common.change}</button></p>
{:else}<label>{F.group}<Field id="{id}vill" bind:value /></label><Chips id="{id}chips" list={groups()} bind:value />{/if}
