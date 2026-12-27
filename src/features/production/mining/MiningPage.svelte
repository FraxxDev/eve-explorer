<script lang="ts">
  import './mining.css';
  import { MediaQuery } from 'svelte/reactivity';
  import type { ProductionData } from '../../../lib/data/types.ts';
  import type { DockColumn } from '../../../lib/domain/dock.ts';
  import { t } from '../../../lib/i18n/index.ts';
  import Dock from '../../../lib/ui/Dock.svelte';
  import MiningLog from './MiningLog.svelte';
  import MiningOptions from './MiningOptions.svelte';
  import OreTable from './OreTable.svelte';
  import { OreValues } from './values.svelte.ts';

  const { data }: { data: ProductionData } = $props();
  // svelte-ignore state_referenced_locally
  const values = new OreValues(data);

  const narrow = new MediaQuery('max-width: 1240px');
  const columns = $derived<DockColumn[]>(narrow.current
    ? [{ width: 270, panels: [{ id: 'options' }] }, { panels: [{ id: 'ores' }, { id: 'log' }] }]
    : [{ width: 270, panels: [{ id: 'options' }] }, { panels: [{ id: 'ores' }] }, { width: 430, panels: [{ id: 'log' }] }]);
</script>

{#snippet options()}<MiningOptions {values} />{/snippet}
{#snippet ores()}<OreTable {values} />{/snippet}
{#snippet log()}<MiningLog {values} />{/snippet}

<Dock page="mining" {columns} panels={[
  { id: 'options', title: t.mining.panels.options, view: options, fit: true, min: 260 },
  { id: 'ores', title: t.mining.panels.ores, view: ores, grow: 3, min: 260 },
  { id: 'log', title: t.mining.panels.log, view: log, grow: 2, min: 220 },
]} />
