<script lang="ts">
  import { t } from '../../lib/i18n/index.ts';
  import type { Level } from '../../lib/domain/market.ts';
  import { int, price } from '../../lib/ui/format.ts';
  import Help from '../../lib/ui/Help.svelte';
  import Jumps from './Jumps.svelte';
  import { pieces, type ItemData } from './item.svelte.ts';
  import { market } from './market.svelte.ts';

  const { data }: { data: ItemData } = $props();
  const ROWS = 20;
</script>

{#snippet orders(title: string, rows: Level[], empty: string)}
  <div>
    <h3>{title} <span class="dim small">{t.market.book.count(int(pieces(rows)))}</span></h3>
    <table class="table"><thead><tr><th class="num">{t.market.price}</th><th class="num">{t.market.pieces}</th></tr></thead><tbody>
      {#each rows.slice(0, ROWS) as row (row.price)}<tr><td class="num bright">{price(row.price)}</td><td class="num">{int(row.volume)}</td></tr>
      {:else}<tr><td class="dim" colspan="2">{empty}</td></tr>{/each}
    </tbody></table>
    {#if rows.length > ROWS}<p class="dim small more">{t.market.book.more(rows.length - ROWS)}</p>{/if}
  </div>
{/snippet}

<section class="panel">
  <header><h2>{t.market.panels.book} · {market.hub.name} <Jumps system={market.hub.system} /> <Help about="book" /></h2></header>
  <div class="body book">
    {#if data.book}
      {@render orders(t.market.book.sellers, data.book.sell, t.market.book.noSellers)}
      {@render orders(t.market.book.buyers, data.book.buy, t.market.book.noBuyers)}
    {:else}<p class="empty">{data.failure ? t.market.noData : t.market.readingOrders}</p>{/if}
  </div>
</section>
