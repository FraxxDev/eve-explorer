<script lang="ts">
  import './planets.css';
  import { MediaQuery } from 'svelte/reactivity';
  import type { ProductionData } from '../../../lib/data/types.ts';
  import type { DockColumn } from '../../../lib/domain/dock.ts';
  import { t } from '../../../lib/i18n/index.ts';
  import Dock from '../../../lib/ui/Dock.svelte';
  import Colonies from './Colonies.svelte';
  import ColonyPlan from './ColonyPlan.svelte';
  import PlanetFinder from './PlanetFinder.svelte';
  import { hub, planner } from './planner.svelte.ts';
  import Products from './Products.svelte';
  import ProgramChart from './ProgramChart.svelte';

  const { data }: { data: ProductionData } = $props();
  // svelte-ignore state_referenced_locally
  planner.start(data);

  $effect(() => void planner.loadPrices(hub().station));

  const narrow = new MediaQuery('max-width: 1240px');
  const LEFT = [{ id: 'colonies' }, { id: 'program' }];
  const RIGHT = [{ id: 'products' }, { id: 'finder' }];
  const columns = $derived<DockColumn[]>(narrow.current
    ? [{ panels: [{ id: 'plan' }, ...LEFT] }, { width: 420, panels: RIGHT }]
    : [{ width: 360, panels: LEFT }, { panels: [{ id: 'plan' }] }, { width: 460, panels: RIGHT }]);
</script>

{#snippet colonies()}<Colonies />{/snippet}
{#snippet program()}<ProgramChart />{/snippet}
{#snippet plan()}<ColonyPlan />{/snippet}
{#snippet products()}<Products />{/snippet}
{#snippet finder()}<PlanetFinder />{/snippet}

<Dock page="planets" {columns} panels={[
  { id: 'colonies', title: t.planets.panels.colonies, view: colonies, min: 180 },
  { id: 'program', title: t.planets.panels.program, view: program, min: 260 },
  { id: 'plan', title: t.planets.panels.plan, view: plan, min: 320 },
  { id: 'products', title: t.planets.panels.products, view: products, min: 200 },
  { id: 'finder', title: t.planets.panels.finder, view: finder, min: 200 },
]} />
