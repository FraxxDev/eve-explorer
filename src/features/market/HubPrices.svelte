<script lang="ts">
  /** Prezzi negli hub: un clic su una riga la sceglie per grafico e ordini. */
  import { splitOf } from '../../lib/domain/appraisal.ts';
  import { locale, t } from '../../lib/i18n/index.ts';
  import { game } from '../../lib/state/game.svelte.ts';
  import { settings } from '../../lib/state/settings.svelte.ts';
  import { int, price } from '../../lib/ui/format.ts';
  import GameLink from '../../lib/ui/GameLink.svelte';
  import Help from '../../lib/ui/Help.svelte';
  import Icon from '../../lib/ui/Icon.svelte';
  import TypeIcon from '../../lib/ui/TypeIcon.svelte';
  import Jumps from './Jumps.svelte';
  import { pieces, type ItemData } from './item.svelte.ts';
  import { isWatched, market, toggleWatch } from './market.svelte.ts';

  const { item, data }: { item: number; data: ItemData } = $props();
  /** Alcuni oggetti occupano millesimi di metro cubo. */
  const size = new Intl.NumberFormat(locale, { maximumSignificantDigits: 4 });
  const name = $derived(game.typeName(item));
  const watched = $derived(isWatched(item));
  const choice = $derived(data.list.length > 1);
  const cheapest = $derived(Math.min(...data.list.flatMap((b) => b.sell[0]?.price ?? [])));
  const richest = $derived(Math.max(...data.list.flatMap((b) => b.buy[0]?.price ?? [])));
</script>

<section class="panel item-head">
  <header>
    <TypeIcon id={item} {name} size={26} /><h2 class="grow">{name} <span class="dim small">{size.format(game.typeVolume(item))} m³</span> <Help about="volume" /></h2>
    <GameLink type={item} label />
    <button class={['btn', { on: watched }]} aria-pressed={watched} onclick={() => toggleWatch(item)}><Icon name="star" />{watched ? t.market.watched : t.market.hubs.watch}</button>
  </header>
  <div class="body flush">
    {#if data.failure}<p class="note bad">{t.market.hubs.unavailable(data.failure)}</p>{/if}
    <table class={['table hub-table', { choice }]}><thead><tr><th>{t.market.hubs.hub} <Help about="hubs" /></th><th class="num">{t.market.hubs.buyAt}</th><th class="num">{t.market.hubs.forSale}</th><th class="num">{t.market.hubs.sellAt}</th><th class="num">{t.market.hubs.wanted}</th><th class="num">{t.market.hubs.split} <Help about="split" /></th></tr></thead><tbody>
      {#each data.list as b (b.hub.name)}
        {const on = $derived(b.hub.name === market.hub.name)}
        {const split = $derived(splitOf(b.buy[0]?.price, b.sell[0]?.price))}
        <tr class={{ on }} onclick={choice ? () => (settings.marketHub = b.hub.name) : undefined}>
          <td>{#if choice}<button class="link" aria-pressed={on}>{b.hub.name}</button>{:else}{b.hub.name}{/if} <Jumps system={b.hub.system} /></td>
          <td class="num bright">{#if b.sell[0]}{price(b.sell[0].price)}{#if choice && b.sell[0].price === cheapest} <span class="tag good">{t.market.hubs.lowest}</span>{/if}{:else}<span class="dim">–</span>{/if}</td><td class="num">{int(pieces(b.sell))}</td>
          <td class="num bright">{#if b.buy[0]}{price(b.buy[0].price)}{#if choice && b.buy[0].price === richest} <span class="tag good">{t.market.hubs.highest}</span>{/if}{:else}<span class="dim">–</span>{/if}</td><td class="num">{int(pieces(b.buy))}</td>
          <td class="num">{#if split}{price(split.split)}<span class="gap small dim">{t.market.hubs.gap} {int(Math.round(split.gap * 100))}%</span>{#if split.wide}<span class="tag warn">{t.market.hubs.wide}</span>{/if}{:else}<span class="dim">–</span>{/if}</td>
        </tr>
      {:else}<tr><td class="dim" colspan="6">{data.failure ? t.market.noData : t.market.readingOrders}</td></tr>{/each}
    </tbody></table>
  </div>
</section>
