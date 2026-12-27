<script lang="ts">
  import { PLEX } from '../../lib/config.ts';
  import { averageOver, type DayPrice, type Level } from '../../lib/domain/market.ts';
  import { game } from '../../lib/state/game.svelte.ts';
  import { settings } from '../../lib/state/settings.svelte.ts';
  import { int, percent, price } from '../../lib/ui/format.ts';
  import Help from '../../lib/ui/Help.svelte';
  import Icon from '../../lib/ui/Icon.svelte';
  import TypeIcon from '../../lib/ui/TypeIcon.svelte';
  import { isWatched, loadBooks, loadHistory, market, toggleWatch, type HubBook } from './market.svelte.ts';
  import SellCalculator from './SellCalculator.svelte';
  import PriceChart from './PriceChart.svelte';

  const { item, tick }: { item: number; tick: number } = $props();
  const ROWS = 8;
  /** Alcuni oggetti occupano millesimi di metro cubo. */
  const size = new Intl.NumberFormat('it-IT', { maximumSignificantDigits: 4 });
  const name = $derived(game.typeName(item));
  const watched = $derived(isWatched(item));

  let books = $state.raw<{ item: number; list: HubBook[] } | undefined>();
  let history = $state.raw<{ key: string; days: DayPrice[] } | undefined>();
  let failure = $state('');

  const list = $derived(books?.item === item ? books.list : []);
  const book = $derived(list.find((b) => b.hub.name === market.hub.name));
  const key = $derived(`${market.hub.region}:${item}`);
  const days = $derived(history?.key === key ? history.days : undefined);
  const cheapest = $derived(Math.min(...list.flatMap((b) => b.sell[0]?.price ?? [])));
  const richest = $derived(Math.max(...list.flatMap((b) => b.buy[0]?.price ?? [])));
  const month = $derived(days && averageOver(days, 30));
  const now = $derived(book?.sell[0]?.price);
  const total = (rows: Level[]) => rows.reduce((sum, l) => sum + l.volume, 0);
  const explain = (e: unknown) => (failure = e instanceof Error ? e.message : String(e));

  $effect(() => {
    void tick;
    const wanted = item;
    failure = '';
    loadBooks(wanted).then((list) => { if (wanted === item) books = { item: wanted, list }; }, explain);
  });
  $effect(() => {
    void tick;
    const wanted = key;
    loadHistory(market.hub, item).then((days) => { if (wanted === key) history = { key: wanted, days }; }, explain);
  });
</script>

{#snippet orders(title: string, rows: Level[], empty: string)}
  <div class="orders">
    <h3>{title} <span class="dim small">{int(total(rows))} pezzi</span></h3>
    <table class="table"><thead><tr><th class="num">Prezzo</th><th class="num">Pezzi</th></tr></thead><tbody>
      {#each rows.slice(0, ROWS) as row (row.price)}<tr><td class="num bright">{price(row.price)}</td><td class="num">{int(row.volume)}</td></tr>
      {:else}<tr><td class="dim" colspan="2">{empty}</td></tr>{/each}
    </tbody></table>
    {#if rows.length > ROWS}<p class="dim small more">e altri {rows.length - ROWS} prezzi</p>{/if}
  </div>
{/snippet}

<div class="detail">
  <section class="panel item-head">
    <header>
      <TypeIcon id={item} {name} size={26} /><h2 class="grow">{name} <span class="dim small">{size.format(game.typeVolume(item))} m³</span> <Help about="volume" /></h2>
      <button class={['btn', { on: watched }]} aria-pressed={watched} onclick={() => toggleWatch(item)}><Icon name="star" />{watched ? 'Osservato' : 'Osserva'}</button>
    </header>
    {#if failure}<p class="note bad">Mercato non disponibile: {failure}</p>{/if}
    <div class="hub-table">
      <table class="table"><thead><tr><th>Hub <Help about="hubs" /></th><th class="num">Compri a</th><th class="num">In vendita</th><th class="num">Vendi a</th><th class="num">Richiesti</th></tr></thead><tbody>
        {#each list as b (b.hub.name)}
          <tr class={{ on: b.hub.name === market.hub.name }}>
            <td>{#if list.length > 1}<button class="link" onclick={() => (settings.marketHub = b.hub.name)}>{b.hub.name}</button>{:else}{b.hub.name}{/if}</td>
            <td class="num bright">{#if b.sell[0]}{price(b.sell[0].price)}{#if list.length > 1 && b.sell[0].price === cheapest} <span class="tag good">più basso</span>{/if}{:else}<span class="dim">–</span>{/if}</td><td class="num">{int(total(b.sell))}</td>
            <td class="num bright">{#if b.buy[0]}{price(b.buy[0].price)}{#if list.length > 1 && b.buy[0].price === richest} <span class="tag good">più alto</span>{/if}{:else}<span class="dim">–</span>{/if}</td><td class="num">{int(total(b.buy))}</td>
          </tr>
        {:else}<tr><td class="dim" colspan="5">{failure ? 'Nessun dato' : 'Leggo gli ordini…'}</td></tr>{/each}
      </tbody></table>
    </div>
  </section>

  {#if item !== PLEX}<SellCalculator {item} {tick} />{/if}

  <section class="panel trend">
    <header><h2 class="grow">Andamento · {market.hub.name} <Help about="history" /></h2>
      {#if month && now}<span class="small dim">oggi {percent(now / month - 1)} rispetto alla media di 30 giorni ({price(month)})</span>{/if}</header>
    <div class="body">
      {#if days && days.length > 1}<PriceChart history={days} />{:else}<p class="empty">{days ? 'Qui non è stato scambiato abbastanza per disegnare un andamento.' : failure ? 'Storico non disponibile.' : 'Leggo lo storico…'}</p>{/if}
    </div>
  </section>

  {#if book}
    <section class="panel">
      <header><h2>Ordini aperti · {market.hub.name} <Help about="book" /></h2></header>
      <div class="book">
        {@render orders('Chi vende', book.sell, 'Nessuno lo vende qui')}
        {@render orders('Chi compra', book.buy, 'Nessuno lo compra qui')}
      </div>
    </section>
  {/if}
</div>
