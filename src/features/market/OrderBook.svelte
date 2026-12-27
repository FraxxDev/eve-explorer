<script lang="ts">
  import type { Level } from '../../lib/domain/market.ts';
  import { int, price } from '../../lib/ui/format.ts';
  import Help from '../../lib/ui/Help.svelte';
  import { pieces, type ItemData } from './item.svelte.ts';
  import { market } from './market.svelte.ts';

  const { data }: { data: ItemData } = $props();
  const ROWS = 20;
</script>

{#snippet orders(title: string, rows: Level[], empty: string)}
  <div>
    <h3>{title} <span class="dim small">{int(pieces(rows))} pezzi</span></h3>
    <table class="table"><thead><tr><th class="num">Prezzo</th><th class="num">Pezzi</th></tr></thead><tbody>
      {#each rows.slice(0, ROWS) as row (row.price)}<tr><td class="num bright">{price(row.price)}</td><td class="num">{int(row.volume)}</td></tr>
      {:else}<tr><td class="dim" colspan="2">{empty}</td></tr>{/each}
    </tbody></table>
    {#if rows.length > ROWS}<p class="dim small more">e altri {rows.length - ROWS} prezzi</p>{/if}
  </div>
{/snippet}

<section class="panel">
  <header><h2>Ordini aperti · {market.hub.name} <Help about="book" /></h2></header>
  <div class="body book">
    {#if data.book}
      {@render orders('Chi vende', data.book.sell, 'Nessuno lo vende qui')}
      {@render orders('Chi compra', data.book.buy, 'Nessuno lo compra qui')}
    {:else}<p class="empty">{data.failure ? 'Nessun dato' : 'Leggo gli ordini…'}</p>{/if}
  </div>
</section>
