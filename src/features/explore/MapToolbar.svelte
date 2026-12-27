<script lang="ts">
  import { game } from '../../lib/state/game.svelte.ts';
  import { pilot } from '../../lib/state/pilot.svelte.ts';
  import { route } from '../../lib/state/route.svelte.ts';
  import Icon from '../../lib/ui/Icon.svelte';
  import SystemSearch from '../../lib/ui/SystemSearch.svelte';
  import { COLOR_MODES, view, type ColorMode } from './view.svelte.ts';

  const here = $derived(pilot.systemId ? game.graph.get(pilot.systemId) : undefined);

  function show(index: number) {
    view.selected = index;
    view.focus([index]);
  }
</script>

<div class="map-toolbar">
  <SystemSearch placeholder="Cerca sulla mappa" onpick={(s) => show(s.index)} />
  <select class="input" bind:value={view.mode} aria-label="Colora la mappa per">
    {#each Object.entries(COLOR_MODES) as [mode, label] (mode)}<option value={mode as ColorMode}>{label}</option>{/each}
  </select>
  <button class="btn icon" title="Inquadra la rotta" aria-label="Inquadra la rotta" disabled={!route.path.length} onclick={() => view.focus(route.remaining)}><Icon name="focus" /></button>
  {#if here}<button class="btn icon" title="Vai alla mia posizione" aria-label="Vai alla mia posizione" onclick={() => show(here.index)}><Icon name="explore" /></button>{/if}
</div>
