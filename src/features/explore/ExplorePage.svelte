<script lang="ts">
  import { t } from '../../lib/i18n/index.ts';
  import './explore.css';
  import type { DockColumn, Rect } from '../../lib/domain/dock.ts';
  import { route } from '../../lib/state/route.svelte.ts';
  import HomePanel from './HomePanel.svelte';
  import MapLegend from './MapLegend.svelte';
  import MapToolbar from './MapToolbar.svelte';
  import PlannerPanel from './PlannerPanel.svelte';
  import RoutePanel from './RoutePanel.svelte';
  import StarMap from './StarMap.svelte';
  import SystemMap from './SystemMap.svelte';
  import SystemPanel from './SystemPanel.svelte';
  import TripPanel from './TripPanel.svelte';
  import Dock from '../../lib/ui/Dock.svelte';
  import { settings } from '../../lib/state/settings.svelte.ts';
  import { systemAt, view } from './view.svelte.ts';

  /** Parte di mappa lasciata libera dalle colonne; assente quando le schede stanno sotto la mappa. */
  let hole = $state<Rect | undefined>();
  let width = $state(1200);
  const selected = $derived(systemAt(view.selected));
  const inside = $derived(systemAt(view.inside));
  const inset = $derived(hole ? { left: hole.x, right: Math.max(0, width - hole.x - hole.w) } : width > 900 ? { left: 328, right: 348 } : { left: 0, right: 0 });
  const COLUMNS: DockColumn[] = [
    { width: 320, panels: [{ id: 'trip' }, { id: 'home' }, { id: 'planner' }] },
    // In cima c'è la barra della mappa.
    { hole: true, top: 38, panels: [{ id: 'interior' }, { id: 'legend' }] },
    { width: 340, panels: [{ id: 'system' }, { id: 'route' }] },
  ];
</script>

<div class="explore" bind:clientWidth={width}>
  <StarMap {inset} />
  <MapToolbar {inset} />
  <Dock page="explore" columns={COLUMNS} bind:hole panels={[
    { id: 'interior', title: t.explore.insideTitle, view: interior, when: !!inside, min: 300, own: true },
    { id: 'legend', title: t.explore.legendTitle, view: legend, when: !inside && settings.showLegend, fit: true, own: true },
    { id: 'system', title: t.explore.panels.system, view: system, when: !!selected, fit: true, min: 320, own: true, raise: view.picks },
    { id: 'route', title: t.explore.panels.route, view: path, when: route.path.length > 1, min: 200 },
    { id: 'trip', title: t.explore.panels.trip, view: trip, fit: true, min: 275 },
    { id: 'home', title: t.explore.panels.home, view: home, fit: true },
    { id: 'planner', title: t.explore.panels.planner, view: planner, fit: true, min: settings.toursOpen ? 220 : undefined },
  ]} />
</div>

{#snippet interior()}<SystemMap system={inside!} />{/snippet}
{#snippet legend()}<MapLegend />{/snippet}
{#snippet system()}<SystemPanel system={selected!} />{/snippet}
{#snippet path()}<RoutePanel />{/snippet}
{#snippet trip()}<TripPanel />{/snippet}
{#snippet planner()}<PlannerPanel />{/snippet}
{#snippet home()}<HomePanel />{/snippet}
