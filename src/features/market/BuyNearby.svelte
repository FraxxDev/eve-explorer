<script lang="ts">
  /** Chi vende l'oggetto entro un certo numero di salti, dal totale più basso. */
  import NewMark from '../../app/NewMark.svelte';
  import { go } from '../../app/router.svelte.ts';
  import { ordersFor } from '../../lib/api/esi.ts';
  import { sellersNear } from '../../lib/domain/buying.ts';
  import type { Order } from '../../lib/domain/market.ts';
  import { t } from '../../lib/i18n/index.ts';
  import { game } from '../../lib/state/game.svelte.ts';
  import { intel } from '../../lib/state/intel.svelte.ts';
  import { locate, type Spot } from '../../lib/state/locations.ts';
  import { explain } from '../../lib/state/personal.svelte.ts';
  import { route } from '../../lib/state/route.svelte.ts';
  import { settings } from '../../lib/state/settings.svelte.ts';
  import { dec, int, isk, price } from '../../lib/ui/format.ts';
  import Help from '../../lib/ui/Help.svelte';
  import Icon from '../../lib/ui/Icon.svelte';
  import Score from '../../lib/ui/Score.svelte';
  import Sec from '../../lib/ui/Sec.svelte';
  import { view } from '../explore/view.svelte.ts';
  import { cart } from './cart.svelte.ts';
  import { market } from './market.svelte.ts';
  import { near } from './near.svelte.ts';
  import NearOptions from './NearOptions.svelte';
  import { origin as start } from './origin.svelte.ts';

  const { item, tick }: { item: number; tick: number } = $props();
  const SHOWN = 12;
  /** Attende che si finisca di spostare il cursore. */
  const PAUSE = 300;

  const quantity = $derived(Math.max(1, Math.floor(market.buying ?? 1)));
  const origin = $derived(start.system);
  const { regions } = $derived(near);
  const inCart = $derived(settings.cart.find((l) => l.typeId === item)?.quantity);

  let answer = $state.raw<{ key: string; orders: Order[]; failed: number } | undefined>();
  let failure = $state('');
  let attempt = $state(0);
  const key = $derived(`${item}:${regions}`);
  const fresh = $derived(answer?.key === key ? answer : undefined);
  const sellers = $derived(fresh && sellersNear(fresh.orders, quantity, near.jumpsTo, settings.buyJumps));
  const shown = $derived(sellers?.slice(0, SHOWN) ?? []);

  $effect(() => {
    void [tick, attempt];
    const wanted = key;
    const list = regions ? regions.split(',').map(Number) : [];
    let current = true;
    failure = '';
    const timer = setTimeout(async () => {
      let failed = 0;
      try {
        const found = await ordersFor(list, [item], 'sell', (ok) => { if (!ok) failed++; });
        if (current && list.length && failed === list.length) failure = t.sell.search.noAnswer;
        else if (current) answer = { key: wanted, orders: [...found.values()].flat(), failed };
      } catch (e) {
        if (current) failure = explain(e);
      }
    }, PAUSE);
    return () => { current = false; clearTimeout(timer); };
  });

  let names = $state.raw<Map<number, Spot>>(new Map());
  const stations = $derived(shown.map((s) => s.station).sort().join());
  $effect(() => {
    if (!stations) return;
    let current = true;
    locate(stations.split(',').map(Number)).then((found) => { if (current) names = found; }, () => undefined);
    return () => (current = false);
  });

  function travel(systemId: number) {
    route.goTo(game.graph.get(systemId)!.index, origin!.index, 'cargo');
    view.focus(route.path);
    go('explore');
  }
</script>

<section class="panel buy">
  <header><h2 class="grow">{t.market.panels.buy} <Help about="buyNearby" /></h2></header>
  <div class="body flush">
    <div class="options">
      <label class="field"><span>{t.market.buy.quantity}{quantity > 1 ? ` · ${dec(quantity * game.typeVolume(item))} m³` : ''}</span><input class="input" type="number" min="1" step="1" bind:value={market.buying} /></label>
      <NearOptions />
      <div class="row to-cart"><button class="btn grow" onclick={() => cart.add(item, quantity)}><Icon name="cart" size={15} />{inCart ? t.market.cart.addMore(int(inCart)) : t.market.cart.addThis}</button><button class="btn" onclick={() => (cart.open = true)}>{t.market.cart.open(settings.cart.length)}</button><NewMark id="cart" /></div>
    </div>
    {#if failure}<div class="note bad">{t.market.hubs.unavailable(failure)} <button class="link" onclick={() => attempt++}>{t.ui.retry}</button></div>{/if}
    {#if fresh?.failed}<p class="note warn small">{t.market.buy.partial(fresh.failed)}</p>{/if}
    {#if sellers?.length}
      <table class="table"><thead><tr><th>{t.market.buy.station}</th><th class="num">{t.market.price}</th><th class="num">{t.market.buy.total}</th><th></th></tr></thead><tbody>
        {#each shown as s, i (s.station)}
          {const system = $derived(game.graph.get(s.systemId)!)}
          <tr>
            <td><div><Sec value={system.security} /> <span class="bright">{system.name}</span> <span class="jumps dim small">{s.jumps ? t.market.buy.jumps(s.jumps) : t.market.buy.here}</span>{#if system.band !== 'high'} <Score score={intel.scoreOf(system.index)} />{/if}</div>
              <div class="dim small">{names.get(s.station)?.name ?? '…'}</div></td>
            <td class="num">{price(s.cost / s.pieces)}{#if s.pieces < quantity}<div class="warn small">{t.market.buy.only(int(s.pieces))}</div>{/if}</td>
            <td class="num bright">{isk(s.cost)}{#if i === 0 && s.pieces === quantity}<div><span class="tag good">{t.market.hubs.lowest}</span></div>{/if}</td>
            <td class="num"><button class="btn" onclick={() => travel(s.systemId)} disabled={!s.jumps}>{t.market.buy.go}</button></td>
          </tr>
        {/each}
      </tbody></table>
      {#if sellers.length > SHOWN}<p class="dim small more">{t.market.buy.more(sellers.length - SHOWN)}</p>{/if}
    {:else if !failure}<p class="empty">{sellers ? t.market.buy.none(near.highOnly) : t.market.readingOrders}</p>{/if}
  </div>
</section>
