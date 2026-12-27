<script lang="ts">
  /** Dove sono le cose, dal luogo che vale di più. */
  import { HUBS } from '../../lib/config.ts';
  import { t } from '../../lib/i18n/index.ts';
  import { settings } from '../../lib/state/settings.svelte.ts';
  import { int, isk } from '../../lib/ui/format.ts';
  import Help from '../../lib/ui/Help.svelte';
  import NeedsAccess from '../../lib/ui/NeedsAccess.svelte';
  import Sec from '../../lib/ui/Sec.svelte';
  import type { Stock } from './stock.svelte.ts';

  const { stock }: { stock: Stock } = $props();
  const money = (value: number) => (stock.priced ? isk(value) : stock.priceFailure ? '–' : '…');
  const rows = $derived(stock.searching ? stock.rows.filter((r) => stock.hits.get(r.place.id)) : stock.rows);
</script>

<section class="panel places">
  <header><h2 class="grow">{t.hangar.panels.places} <Help about="hangar" /></h2></header>
  <div class="body flush">
    {#if stock.who === undefined}<NeedsAccess />
    {:else}
      <div class="options">
        <label class="field"><span>{t.hangar.hub}</span><select class="input" bind:value={settings.marketHub}>{#each HUBS as hub (hub.name)}<option>{hub.name}</option>{/each}</select></label>
        <label class="field"><span>{t.hangar.value} <Help about="hangarValue" /></span><select class="input" bind:value={settings.hangarSale}><option value="now">{t.hangar.now}</option><option value="order">{t.hangar.order}</option></select></label>
      </div>
      {#if stock.failure || stock.priceFailure}<div class="note bad">{stock.failure ? t.hangar.unavailable(stock.failure) : t.hangar.noPrices(stock.priceFailure)} <button class="link" onclick={stock.retry}>{t.ui.retry}</button></div>{/if}
      {#if stock.loaded}
        <div class="list">
          <button class={['item sum', { on: !stock.open }]} onclick={() => (stock.selected = undefined)}>
            <span class="grow"><span class="bright">{t.hangar.everywhere}</span><span class="dim small">{t.hangar.count(stock.rows.length)} · {t.hangar.pieces(stock.total.pieces, int(stock.total.pieces))}</span></span><b class="bright">{money(stock.total.value)}</b></button>
          {#each rows as row (row.place.id)}
            <button class={['item', { on: stock.selected === row.place.id }]} onclick={() => (stock.selected = row.place.id)}>
              <span class="grow"><span class="ellipsis" title={row.name}>{row.name}</span>
                <span class="dim small">{#if row.system}<Sec value={row.system.security} /> {row.system.name}{:else}{row.place.safety ? t.hangar.safetyHint : t.hangar.unreadable}{/if}{row.jumps === undefined ? '' : ` · ${row.jumps ? t.market.buy.jumps(row.jumps) : t.market.buy.here}`}</span></span>
              <span class="num"><b class="bright">{money(row.worth.value)}</b><br /><span class="dim small">{stock.searching ? t.hangar.found(stock.hits.get(row.place.id) ?? 0) : t.hangar.pieces(row.worth.pieces, int(row.worth.pieces))}</span></span>
            </button>
          {:else}<p class="empty">{stock.searching ? t.hangar.noMatch : t.hangar.empty}</p>{/each}
        </div>
      {:else if !stock.failure}<p class="empty">{t.hangar.reading}</p>{/if}
    {/if}
  </div>
</section>
