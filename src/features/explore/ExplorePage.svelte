<script lang="ts">
  import './explore.css';
  import { route } from '../../lib/state/route.svelte.ts';
  import HomePanel from './HomePanel.svelte';
  import MapLegend from './MapLegend.svelte';
  import MapToolbar from './MapToolbar.svelte';
  import PlannerPanel from './PlannerPanel.svelte';
  import RoutePanel from './RoutePanel.svelte';
  import StarMap from './StarMap.svelte';
  import SystemMap from './SystemMap.svelte';
  import SystemPanel from './SystemPanel.svelte';
  import { settings } from '../../lib/state/settings.svelte.ts';
  import { systemAt, view } from './view.svelte.ts';

  let width = $state(1200);
  const selected = $derived(systemAt(view.selected));
  const inside = $derived(systemAt(view.inside));
  // Sotto questa larghezza i pannelli stanno sotto la mappa.
  const inset = $derived(width > 900 ? { left: 320, right: 340 } : { left: 0, right: 0 });
</script>

<div class="explore" bind:clientWidth={width}>
  <StarMap {inset} />
  <MapToolbar />
  {#if inside}<SystemMap system={inside} />
  {:else if settings.showLegend}<MapLegend />{/if}
  <div class="dock left"><PlannerPanel /><HomePanel /></div>
  <div class="dock right">
    {#if selected}<SystemPanel system={selected} />{/if}
    {#if route.path.length > 1}<RoutePanel />{/if}
  </div>
</div>
