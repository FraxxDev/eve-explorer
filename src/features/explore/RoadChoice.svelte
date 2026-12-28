<script lang="ts">
  /** Strade più sicure o più rapide: cambiando, giri proposti e rotta si ricalcolano subito. */
  import NewMark from '../../app/NewMark.svelte';
  import type { RoadStyle } from '../../lib/domain/planner.ts';
  import { t } from '../../lib/i18n/index.ts';
  import { route } from '../../lib/state/route.svelte.ts';
  import { settings } from '../../lib/state/settings.svelte.ts';
  import Help from '../../lib/ui/Help.svelte';

  const STYLES: RoadStyle[] = ['safe', 'fast'];
</script>

<div class="roads" role="group" aria-label={t.explore.roads.title}>
  <span class="dim small">{t.explore.roads.title} <Help about="roads" /></span>
  {#each STYLES as style (style)}
    <button class={['btn', { on: settings.roads === style }]} aria-pressed={settings.roads === style} disabled={route.planning} onclick={() => route.changeRoads(style)}>{t.explore.roads[style]}</button>
  {/each}
  <NewMark id="roads" />
</div>
