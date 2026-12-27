<script lang="ts">
  /** Cosa c'è nel luogo scelto, o ovunque. */
  import { go } from '../../app/router.svelte.ts';
  import { sellable } from '../../lib/domain/assets.ts';
  import { t } from '../../lib/i18n/index.ts';
  import { game } from '../../lib/state/game.svelte.ts';
  import { route } from '../../lib/state/route.svelte.ts';
  import { int, isk } from '../../lib/ui/format.ts';
  import Icon from '../../lib/ui/Icon.svelte';
  import { view } from '../explore/view.svelte.ts';
  import { cargo } from '../sell/cargo.svelte.ts';
  import ItemRows from './ItemRows.svelte';
  import type { Stock } from './stock.svelte.ts';

  const { stock }: { stock: Stock } = $props();
  const PAGE = 100;
  let shown = $state(PAGE);
  $effect(() => {
    void [stock.selected, stock.search];
    shown = PAGE;
  });

  const { open } = $derived(stock);
  /** Solo ciò che il mercato conosce e accetta. */
  const goods = $derived(open ? [...sellable(open.place.items)].filter(([type]) => game.item(type)) : []);
  /** Un carico già scritto in Vendi non si perde senza dirlo. */
  let asking = $state(false);

  function travel() {
    route.goTo(open!.system!.index);
    view.focus(route.path);
    go('explore');
  }

  function sell() {
    if (cargo.text.trim() && !asking) return (asking = true);
    asking = false;
    cargo.text = goods.map(([type, quantity]) => `${game.typeName(type)}\t${quantity}`).join('\n');
    cargo.origin = open!.system?.id;
    go('sell');
  }
</script>

<section class="panel contents">
  <header><h2 class="grow">{open ? open.name : t.hangar.panels.contents}</h2>{#if open && stock.priced}<b class="bright">{isk(open.worth.value)}</b>{/if}</header>
  <div class="body flush">
    <div class="tools">
      <input class="input" style:width="min(280px, 100%)" type="search" placeholder={t.hangar.search} aria-label={t.hangar.search} bind:value={stock.search} />
      {#if open}
        <button class="btn" onclick={sell} disabled={!goods.length}><Icon name="sell" size={15} />{t.hangar.sell}</button>
        {#if open.system}<button class="btn" onclick={travel} disabled={open.jumps === 0}><Icon name="explore" size={15} />{t.market.buy.go}</button>{/if}
      {/if}
    </div>
    {#if asking}<div class="note warn stack" role="alertdialog" aria-label={t.hangar.sell}><p>{t.hangar.replace}</p><div class="row"><button class="btn" onclick={() => (asking = false)}>{t.explore.cancel}</button><button class="btn primary" onclick={sell}>{t.hangar.replaceYes}</button></div></div>{/if}
    {#if stock.contents.length}
      <table class="table"><thead><tr><th>{t.hangar.item}</th><th class="num">{t.hangar.quantity}</th><th class="num">m³</th><th class="num">{t.hangar.value}</th></tr></thead><tbody>
        {#each stock.contents.slice(0, shown) as { item, from } (`${from.place.id}:${item.id}`)}<ItemRows {stock} {item} place={open ? undefined : from.name} />{/each}
      </tbody></table>
      {#if stock.contents.length > shown}<div class="more"><button class="btn" onclick={() => (shown += PAGE)}>{t.hangar.more(int(stock.contents.length - shown))}</button></div>{/if}
      {#if stock.priced && !stock.searching && (open?.worth ?? stock.total).unpriced}<p class="note small">{t.hangar.unpriced((open?.worth ?? stock.total).unpriced)}</p>{/if}
    {:else}<p class="empty">{stock.loaded ? (stock.searching ? t.hangar.noMatch : t.hangar.empty) : t.hangar.hint}</p>{/if}
  </div>
</section>
