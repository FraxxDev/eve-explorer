<script lang="ts">
  import './market.css';
  import { MediaQuery } from 'svelte/reactivity';
  import { PLEX } from '../../lib/config.ts';
  import type { DockColumn } from '../../lib/domain/dock.ts';
  import Dock from '../../lib/ui/Dock.svelte';
  import Catalogue from './Catalogue.svelte';
  import HubPrices from './HubPrices.svelte';
  import { ItemData } from './item.svelte.ts';
  import { market } from './market.svelte.ts';
  import OrderBook from './OrderBook.svelte';
  import SellCalculator from './SellCalculator.svelte';
  import Trend from './Trend.svelte';
  import WatchList from './WatchList.svelte';

  /** Gli ordini di CCP cambiano ogni 5 minuti; il margine lascia scadere la copia locale. */
  const REFRESH = 5 * 60_000 + 5000;
  let tick = $state(0);
  const data = new ItemData(() => tick);
  const open = $derived(market.item !== undefined);

  /** Prezzi, andamento e ordini stanno insieme; il calcolatore ha la sua colonna, se lo schermo lo permette. */
  const narrow = new MediaQuery('max-width: 1240px');
  const LEFT = [{ id: 'catalogue' }, { id: 'watch' }];
  const CENTER = [{ id: 'hint' }, { id: 'hubs' }, { id: 'trend' }, { id: 'book' }];
  const columns = $derived<DockColumn[]>(narrow.current
    ? [{ width: 290, panels: LEFT }, { panels: [...CENTER, { id: 'calculator' }] }]
    : [{ width: 290, panels: LEFT }, { panels: CENTER }, { width: 370, panels: [{ id: 'calculator' }] }]);

  $effect(() => {
    const timer = setInterval(() => tick++, REFRESH);
    return () => clearInterval(timer);
  });
</script>

{#snippet catalogue()}<Catalogue />{/snippet}
{#snippet watch()}<WatchList {tick} />{/snippet}
{#snippet hint()}<section class="panel"><p class="empty">Scegli un oggetto dal catalogo per vedere i prezzi negli hub, l'andamento nel tempo e gli ordini aperti.</p></section>{/snippet}
{#snippet hubs()}<HubPrices item={market.item!} {data} />{/snippet}
{#snippet trend()}<Trend {data} />{/snippet}
{#snippet book()}<OrderBook {data} />{/snippet}
{#snippet calculator()}<SellCalculator item={market.item!} {tick} />{/snippet}

<Dock page="market" {columns} panels={[
  { id: 'catalogue', title: 'Catalogo', view: catalogue, grow: 3, min: 200 },
  { id: 'hint', title: 'Suggerimento', view: hint, when: !open, own: true },
  { id: 'hubs', title: 'Prezzi negli hub', view: hubs, when: open, fit: true, min: 230 },
  { id: 'trend', title: 'Andamento', view: trend, when: open, grow: 3, min: 240 },
  { id: 'book', title: 'Ordini aperti', view: book, when: open, grow: 2, min: 150 },
  { id: 'calculator', title: 'Quanto ci guadagni', view: calculator, when: open && market.item !== PLEX, grow: 3, min: 300 },
  { id: 'watch', title: 'Osservati', view: watch, grow: 2, min: 140 },
]} />
