<script lang="ts">
  import './wallet.css';
  import { MediaQuery } from 'svelte/reactivity';
  import type { DockColumn } from '../../lib/domain/dock.ts';
  import { t } from '../../lib/i18n/index.ts';
  import Dock from '../../lib/ui/Dock.svelte';
  import OrdersPanel from './OrdersPanel.svelte';
  import SummaryPanel from './SummaryPanel.svelte';
  import TradesPanel from './TradesPanel.svelte';

  const narrow = new MediaQuery('max-width: 1280px');
  const columns = $derived<DockColumn[]>(narrow.current
    ? [{ width: 380, panels: [{ id: 'summary' }] }, { panels: [{ id: 'orders' }, { id: 'trades' }] }]
    : [{ width: 400, panels: [{ id: 'summary' }] }, { panels: [{ id: 'orders' }] }, { width: 560, panels: [{ id: 'trades' }] }]);
</script>

{#snippet summary()}<SummaryPanel />{/snippet}
{#snippet orders()}<OrdersPanel />{/snippet}
{#snippet trades()}<TradesPanel />{/snippet}

<Dock page="wallet" {columns} panels={[
  { id: 'summary', title: t.wallet.panels.summary, view: summary, min: 260 },
  { id: 'orders', title: t.wallet.panels.orders, view: orders, min: 220 },
  { id: 'trades', title: t.wallet.panels.trades, view: trades, min: 220 },
]} />
