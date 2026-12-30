<script lang="ts">
  import { t } from '../../lib/i18n/index.ts';
  import './market.css';
  import { MediaQuery } from 'svelte/reactivity';
  import { PLEX } from '../../lib/config.ts';
  import type { DockColumn } from '../../lib/domain/dock.ts';
  import Dock from '../../lib/ui/Dock.svelte';
  import BuyNearby from './BuyNearby.svelte';
  import { cart } from './cart.svelte.ts';
  import CartPanel from './CartPanel.svelte';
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
  const trading = $derived(open && market.item !== PLEX);

  /** Prezzi, andamento e ordini stanno insieme; il calcolatore ha la sua colonna, se lo schermo lo permette. */
  const narrow = new MediaQuery('max-width: 1240px');
  const LEFT = [{ id: 'catalogue' }, { id: 'watch' }];
  const CENTER = [{ id: 'hint' }, { id: 'hubs' }, { id: 'trend' }, { id: 'book' }];
  const columns = $derived<DockColumn[]>(narrow.current
    ? [{ width: 290, panels: LEFT }, { panels: [...CENTER, { id: 'buy' }, { id: 'cart' }, { id: 'calculator' }] }]
    : [{ width: 290, panels: LEFT }, { panels: CENTER }, { width: 370, panels: [{ id: 'buy' }, { id: 'cart' }, { id: 'calculator' }] }]);

  $effect(() => {
    const timer = setInterval(() => tick++, REFRESH);
    return () => clearInterval(timer);
  });
</script>

{#snippet catalogue()}<Catalogue />{/snippet}
{#snippet watch()}<WatchList {tick} />{/snippet}
{#snippet hint()}<section class="panel"><p class="empty">{t.market.hint}</p></section>{/snippet}
{#snippet hubs()}<HubPrices item={market.item!} {data} />{/snippet}
{#snippet trend()}<Trend {data} />{/snippet}
{#snippet book()}<OrderBook {data} />{/snippet}
{#snippet buy()}<BuyNearby item={market.item!} {tick} />{/snippet}
{#snippet basket()}<CartPanel />{/snippet}
{#snippet calculator()}<SellCalculator item={market.item!} {tick} {data} />{/snippet}

<Dock page="market" {columns} panels={[
  { id: 'catalogue', title: t.market.panels.catalogue, view: catalogue, grow: 3, min: 200 },
  { id: 'hint', title: t.market.panels.hint, view: hint, when: !open, own: true },
  { id: 'hubs', title: t.market.panels.hubs, view: hubs, when: open, fit: true, min: 230 },
  { id: 'trend', title: t.market.panels.trend, view: trend, when: open, grow: 3, min: 240 },
  { id: 'book', title: t.market.panels.book, view: book, when: open, grow: 2, min: 150 },
  { id: 'buy', title: t.market.panels.buy, view: buy, when: trading && !cart.open, grow: 3, min: 280 },
  { id: 'cart', title: t.market.panels.cart, view: basket, when: !trading || cart.open, own: true, grow: 3, min: 240 },
  { id: 'calculator', title: t.market.panels.calculator, view: calculator, when: trading && !cart.open, grow: 3, min: 300 },
  { id: 'watch', title: t.market.panels.watch, view: watch, grow: 2, min: 140 },
]} />
