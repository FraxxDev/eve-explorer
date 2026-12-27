<script lang="ts">
  /** Ordini aperti: quanto resta, quando scadono e se qualcuno è passato davanti. */
  import { regionOrders } from '../../lib/api/esi.ts';
  import { pool } from '../../lib/api/http.ts';
  import { beatenBy, type MyOrder } from '../../lib/domain/wallet.ts';
  import { t } from '../../lib/i18n/index.ts';
  import { isStation, locate, type Spot } from '../../lib/state/locations.ts';
  import { Personal } from '../../lib/state/personal.svelte.ts';
  import { duration, int, isk, price } from '../../lib/ui/format.ts';
  import Help from '../../lib/ui/Help.svelte';
  import NeedsAccess from '../../lib/ui/NeedsAccess.svelte';
  import ItemLink from '../market/ItemLink.svelte';
  import { loadOrders } from './sources.ts';

  const SOON = 3 * 86_400_000;
  const orders = new Personal('esi-markets.read_character_orders.v1', loadOrders);
  let spots = $state.raw<Map<number, Spot>>(new Map());
  /** Prezzo che passa davanti, per ordine. Un ordine assente non è stato confrontato. */
  let beaten = $state.raw<Map<number, number | undefined>>(new Map());

  $effect(() => {
    const list = orders.rows;
    if (!list?.length) return;
    let current = true;
    locate(list.map((o) => o.station)).then((found) => { if (current) spots = found; }, () => undefined);
    // Gli ordini nelle strutture dei giocatori non sono pubblici: lì il confronto non si può fare.
    void pool(list.filter((o) => isStation(o.station)), 6, async (o): Promise<[number, number | undefined][]> => {
      try {
        return [[o.id, beatenBy(o, await regionOrders(o.region, o.type, o.buy ? 'buy' : 'sell'), list)]];
      } catch {
        return [];
      }
    }).then((found) => { if (current) beaten = new Map(found.flat()); });
    return () => (current = false);
  });

  const now = Date.now();
  const sum = (buy: boolean) => (orders.rows ?? []).filter((o) => o.buy === buy).reduce((total, o) => total + (buy ? o.escrow : o.price * o.left), 0);
  const sorted = $derived([...(orders.rows ?? [])].sort((a, b) => Number(b.ends > now) - Number(a.ends > now) || Number(beaten.get(b.id) !== undefined) - Number(beaten.get(a.id) !== undefined) || a.ends - b.ends));
  const place = (o: MyOrder) => spots.get(o.station)?.name ?? '…';
</script>

<section class="panel orders">
  <header><h2 class="grow">{t.wallet.panels.orders} <Help about="walletOrders" /></h2>{#if orders.rows?.length}<span class="dim small">{t.wallet.orders.totals(isk(sum(false)), isk(sum(true)))}</span>{/if}</header>
  <div class="body flush">
    {#if orders.who === undefined}<NeedsAccess />
    {:else if orders.failure}<div class="note bad">{t.wallet.unavailable(orders.failure)} <button class="link" onclick={orders.retry}>{t.ui.retry}</button></div>
    {:else if !orders.rows}<p class="empty">{t.wallet.reading}</p>
    {:else if !sorted.length}<p class="empty">{t.wallet.orders.none}</p>
    {:else}
      <table class="table"><thead><tr><th>{t.wallet.orders.item}</th><th class="num">{t.wallet.orders.price}</th><th class="num">{t.wallet.orders.left}</th><th class="num">{t.wallet.orders.ends}</th></tr></thead><tbody>
        {#each sorted as o (o.id)}
          {const rival = $derived(beaten.get(o.id))}
          <tr>
            <td><span class="tag">{o.buy ? t.wallet.buy : t.wallet.sell}</span> <ItemLink type={o.type} /><br /><span class="dim small">{place(o)}</span></td>
            <td class="num bright">{price(o.price)}<br />{#if rival !== undefined}<span class="warn small">{t.wallet.orders.beaten(price(rival))}</span>{:else if beaten.has(o.id)}<span class="good small">{t.wallet.orders.first}</span>{:else if !isStation(o.station)}<span class="dim small">{t.wallet.orders.unknown}</span>{/if}</td>
            <td class="num">{int(o.left)}<br /><span class="dim small">{t.wallet.orders.of(int(o.total))}</span></td>
            <td class={['num', { warn: o.ends - now < SOON }]}>{o.ends > now ? duration(o.ends - now) : t.wallet.orders.expired}</td>
          </tr>
        {/each}
      </tbody></table>
    {/if}
  </div>
</section>
