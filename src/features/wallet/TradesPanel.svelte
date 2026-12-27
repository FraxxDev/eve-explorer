<script lang="ts">
  /** Ultimi acquisti e vendite sul mercato. */
  import { nameMatcher } from '../../lib/domain/catalogue.ts';
  import { locale, t } from '../../lib/i18n/index.ts';
  import { game } from '../../lib/state/game.svelte.ts';
  import { locate, type Spot } from '../../lib/state/locations.ts';
  import { Personal } from '../../lib/state/personal.svelte.ts';
  import { int, isk, price } from '../../lib/ui/format.ts';
  import Help from '../../lib/ui/Help.svelte';
  import NeedsAccess from '../../lib/ui/NeedsAccess.svelte';
  import ItemLink from '../market/ItemLink.svelte';
  import { loadTrades } from './sources.ts';

  const PAGE = 60;
  const dates = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' });
  const trades = new Personal('esi-wallet.read_character_wallet.v1', loadTrades);
  let side = $state<'all' | 'buy' | 'sell'>('all');
  let search = $state('');
  let shown = $state(PAGE);
  let spots = $state.raw<Map<number, Spot>>(new Map());

  const matches = $derived(nameMatcher(search));
  const rows = $derived((trades.rows ?? []).filter((r) => (side === 'all' || r.buy === (side === 'buy')) && matches(game.typeName(r.type))));

  $effect(() => {
    if (!trades.rows?.length) return;
    let current = true;
    locate(trades.rows.map((r) => r.place)).then((found) => { if (current) spots = found; }, () => undefined);
    return () => (current = false);
  });
</script>

<section class="panel trades">
  <header><h2 class="grow">{t.wallet.panels.trades} <Help about="walletTrades" /></h2></header>
  <div class="body flush">
    {#if trades.who === undefined}<NeedsAccess />
    {:else if trades.failure}<div class="note bad">{t.wallet.unavailable(trades.failure)} <button class="link" onclick={trades.retry}>{t.ui.retry}</button></div>
    {:else if !trades.rows}<p class="empty">{t.wallet.reading}</p>
    {:else}
      <div class="row wrap more">
        <select class="input" style:width="auto" aria-label={t.wallet.trades.side} bind:value={side}><option value="all">{t.wallet.trades.all}</option><option value="sell">{t.wallet.trades.sales}</option><option value="buy">{t.wallet.trades.purchases}</option></select>
        <input class="input grow" style:width="160px" type="search" placeholder={t.wallet.trades.search} aria-label={t.wallet.trades.search} bind:value={search} />
      </div>
      {#if rows.length}
        <table class="table"><thead><tr><th>{t.wallet.trades.when}</th><th>{t.wallet.orders.item}</th><th class="num">{t.wallet.orders.price}</th><th class="num">{t.wallet.trades.total}</th></tr></thead><tbody>
          {#each rows.slice(0, shown) as r (r.id)}
            <tr><td class="dim small">{dates.format(r.date)}</td>
              <td>{int(r.quantity)} × <ItemLink type={r.type} /><br /><span class="dim small">{spots.get(r.place)?.name ?? '…'}</span></td>
              <td class="num">{price(r.price)}</td><td class={['num', r.buy ? 'bright' : 'good']}>{r.buy ? '−' : '+'}{isk(r.price * r.quantity)}</td></tr>
          {/each}
        </tbody></table>
        {#if rows.length > shown}<div class="more"><button class="btn" onclick={() => (shown += PAGE)}>{t.hangar.more(int(rows.length - shown))}</button></div>{/if}
      {:else}<p class="empty">{t.wallet.trades.none}</p>{/if}
    {/if}
  </div>
</section>
