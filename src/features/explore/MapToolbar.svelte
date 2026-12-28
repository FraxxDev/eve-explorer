<script lang="ts">
  import { t } from '../../lib/i18n/index.ts';
  import NewMark from '../../app/NewMark.svelte';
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
    view.pick(index);
    view.focus([index]);
  }
</script>

<div class="map-toolbar" style:left="{inset.left + 8}px" style:right="{inset.right + 8}px">
  <SystemSearch placeholder={t.explore.toolbar.search} onpick={(s) => show(s.index)} />
  <select class="input" bind:value={view.mode} aria-label={t.explore.toolbar.colorBy}>
    {#each Object.entries(COLOR_MODES) as [mode, label] (mode)}<option value={mode as ColorMode}>{label}</option>{/each}
  </select>
  <button class="btn icon" title={t.explore.toolbar.frameRoute} aria-label={t.explore.toolbar.frameRoute} disabled={!route.path.length} onclick={() => view.focus(route.remaining)}><Icon name="focus" /></button>
  {#if here}<button class="btn icon" title={t.explore.toolbar.myPosition} aria-label={t.explore.toolbar.myPosition} onclick={() => show(here.index)}><Icon name="explore" /></button>{/if}
  <button class={['btn icon', { on: view.inside !== undefined }]} title={t.explore.insideTitle} aria-label={t.explore.insideTitle} aria-pressed={view.inside !== undefined} onclick={toggleInside}><Icon name="orbit" /></button>
  <button class={['btn', { on: settings.showLegend }]} title={t.explore.legendHint} aria-pressed={settings.showLegend} onclick={() => { settings.showLegend = view.inside !== undefined || !settings.showLegend; view.inside = undefined; }}><Icon name="legend" />{t.explore.legendTitle}</button>
  <NewMark id="legend" />
</div>
