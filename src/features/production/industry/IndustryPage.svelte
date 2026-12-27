<script lang="ts">
  import './industry.css';
  import { MediaQuery } from 'svelte/reactivity';
  import type { ProductionData } from '../../../lib/data/types.ts';
  import type { DockColumn } from '../../../lib/domain/dock.ts';
  import { t } from '../../../lib/i18n/index.ts';
  import Dock from '../../../lib/ui/Dock.svelte';
  import BlueprintList from './BlueprintList.svelte';
  import { Calculation, choice } from './calculator.svelte.ts';
  import JobList from './JobList.svelte';
  import Materials from './Materials.svelte';
  import Result from './Result.svelte';
  import Setup from './Setup.svelte';

  const { data }: { data: ProductionData } = $props();
  const calc = new Calculation();
  const open = $derived(!!choice.recipe);

  const narrow = new MediaQuery('max-width: 1240px');
  const LEFT = [{ id: 'jobs' }, { id: 'blueprints' }];
  const columns = $derived<DockColumn[]>(narrow.current
    ? [{ width: 300, panels: LEFT }, { panels: [{ id: 'setup' }, { id: 'result' }, { id: 'materials' }] }]
    : [{ width: 320, panels: LEFT }, { panels: [{ id: 'setup' }, { id: 'materials' }] }, { width: 390, panels: [{ id: 'result' }] }]);
</script>

{#snippet running()}<JobList {data} />{/snippet}
{#snippet blueprints()}<BlueprintList {data} />{/snippet}
{#snippet setup()}<Setup {data} {calc} />{/snippet}
{#snippet materials()}<Materials {calc} />{/snippet}
{#snippet result()}<Result {calc} />{/snippet}

<Dock page="industry" {columns} panels={[
  { id: 'jobs', title: t.industry.panels.jobs, view: running, grow: 2, min: 160 },
  { id: 'blueprints', title: t.industry.panels.blueprints, view: blueprints, grow: 3, min: 180 },
  { id: 'setup', title: t.industry.panels.setup, view: setup, fit: true, min: 400 },
  { id: 'materials', title: t.industry.panels.materials, view: materials, when: open, grow: 2, min: 180 },
  { id: 'result', title: t.industry.panels.result, view: result, when: open, fit: true, min: 400 },
]} />
