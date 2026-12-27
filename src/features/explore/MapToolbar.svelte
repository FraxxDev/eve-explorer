<script lang="ts">
  import { game } from '../../lib/state/game.svelte.ts';
  import { pilot } from '../../lib/state/pilot.svelte.ts';
  import { route } from '../../lib/state/route.svelte.ts';
  import { settings } from '../../lib/state/settings.svelte.ts';
  import Icon from '../../lib/ui/Icon.svelte';
  import SystemSearch from '../../lib/ui/SystemSearch.svelte';
  import { COLOR_MODES, view, type ColorMode } from './view.svelte.ts';

  const { inset }: { inset: { left: number; right: number } } = $props();
  const here = $derived(pilot.systemId ? game.graph.get(pilot.systemId) : undefined);

  /** Interno del sistema scelto, altrimenti di dove sei o di dove parti. */
  function toggleInside() {
    view.inside = view.inside === undefined ? view.selected ?? here?.index ?? route.path[route.progress] ?? game.graph.get(settings.startSystem)?.index : undefined;
    if (view.inside !== undefined) view.selected = view.inside;
  }

  function show(index: number) {
    view.selected = index;
    view.focus([index]);
  }
</script>

<div class="map-toolbar" style:left="{inset.left + 8}px" style:right="{inset.right + 8}px">
  <SystemSearch placeholder="Cerca sulla mappa" onpick={(s) => show(s.index)} />
  <select class="input" bind:value={view.mode} aria-label="Colora la mappa per">
    {#each Object.entries(COLOR_MODES) as [mode, label] (mode)}<option value={mode as ColorMode}>{label}</option>{/each}
  </select>
  <button class="btn icon" title="Inquadra la rotta" aria-label="Inquadra la rotta" disabled={!route.path.length} onclick={() => view.focus(route.remaining)}><Icon name="focus" /></button>
  {#if here}<button class="btn icon" title="Vai alla mia posizione" aria-label="Vai alla mia posizione" onclick={() => show(here.index)}><Icon name="explore" /></button>{/if}
  <button class={['btn icon', { on: view.inside !== undefined }]} title="Interno del sistema" aria-label="Interno del sistema" aria-pressed={view.inside !== undefined} onclick={toggleInside}><Icon name="orbit" /></button>
  <button class={['btn icon', { on: settings.showLegend }]} title="Legenda" aria-label="Legenda" aria-pressed={settings.showLegend} onclick={() => { settings.showLegend = view.inside !== undefined || !settings.showLegend; view.inside = undefined; }}><Icon name="help" /></button>
</div>
