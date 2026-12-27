<script lang="ts">
  /** Chi vende l'oggetto entro un certo numero di salti, dal totale più basso. */
  import { go } from '../../app/router.svelte.ts';
  import { ordersFor } from '../../lib/api/esi.ts';
  import { sellersNear } from '../../lib/domain/buying.ts';
  import type { Order } from '../../lib/domain/market.ts';
  import { t } from '../../lib/i18n/index.ts';
  import { game } from '../../lib/state/game.svelte.ts';
  import { intel } from '../../lib/state/intel.svelte.ts';
  import { locate, type Spot } from '../../lib/state/locations.ts';
  import { explain } from '../../lib/state/personal.svelte.ts';
  import { pilot } from '../../lib/state/pilot.svelte.ts';
  import { route } from '../../lib/state/route.svelte.ts';
  import { settings } from '../../lib/state/settings.svelte.ts';
  import { dec, int, isk, price } from '../../lib/ui/format.ts';
  import Help from '../../lib/ui/Help.svelte';
  import Score from '../../lib/ui/Score.svelte';
  import Sec from '../../lib/ui/Sec.svelte';
  import SystemSearch from '../../lib/ui/SystemSearch.svelte';
  import { view } from '../explore/view.svelte.ts';
  import { cargo } from '../sell/cargo.svelte.ts';
  import { market } from './market.svelte.ts';

  const { item, tick }: { item: number; tick: number } = $props();
  const SHOWN = 12;
  /** Attende che si finisca di spostare il cursore. */
  const PAUSE = 300;

  const quantity = $derived(Math.max(1, Math.floor(market.buying ?? 1)));
  const origin = $derived(game.graph.get(cargo.origin ?? pilot.systemId ?? settings.startSystem));
  /** Salti contando solo i sistemi ammessi: con "solo highsec" anche la strada resta in highsec. */
  const tree = $derived(origin && game.graph.explore(origin.index, {
    maxHops: settings.buyJumps,
    costOf: settings.buyBand === 'high' ? (i) => (game.graph.systems[i].band === 'high' ? 1 : Infinity) : undefined,
  }));
  const jumpsTo = $derived((id: number) => {
    const target = game.graph.get(id);
    const hops = target && tree ? tree.hops[target.index] : -1;
    return hops < 0 ? Infinity : hops;
  });
  const regions = $derived(tree ? [...new Set(game.graph.systems.filter((s) => s.stations && tree.hops[s.index] >= 0).map((s) => s.regionId))].sort((a, b) => a - b).join() : '');

  let answer = $state.raw<{ key: string; orders: Order[]; failed: number } | undefined>();
  let failure = $state('');
  let attempt = $state(0);
  const key = $derived(`${item}:${regions}`);
  const fresh = $derived(answer?.key === key ? answer : undefined);
  const sellers = $derived(fresh && sellersNear(fresh.orders, quantity, jumpsTo, settings.buyJumps));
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
    route.goTo(game.graph.get(systemId)!.index, origin!.index);
    view.focus(route.path);
    go('explore');
  }
</script>

<section class="panel buy">
  <header><h2 class="grow">{t.market.panels.buy} <Help about="buyNearby" /></h2></header>
  <div class="body flush">
    <div class="options">
      <label class="field"><span>{t.market.buy.quantity}{quantity > 1 ? ` · ${dec(quantity * game.typeVolume(item))} m³` : ''}</span><input class="input" type="number" min="1" step="1" bind:value={market.buying} /></label>
      <div class="field"><span>{t.market.calculator.from}</span><SystemSearch value={origin} placeholder={t.market.currentSystem} onpick={(s) => (cargo.origin = s.id)} /></div>
      <label class="field"><span>{t.market.buy.within} <b class="bright">{t.market.buy.jumps(settings.buyJumps)}</b></span><input type="range" min="0" max="30" bind:value={settings.buyJumps} /></label>
      <label class="field"><span>{t.market.buy.where}</span><select class="input" bind:value={settings.buyBand}><option value="high">{t.market.buy.onlyHigh}</option><option value="any">{t.market.buy.anywhere}</option></select></label>
    </div>
    {#if failure}<div class="note bad">{t.market.hubs.unavailable(failure)} <button class="link" onclick={() => attempt++}>{t.ui.retry}</button></div>{/if}
    {#if fresh?.failed}<p class="note warn small">{t.market.buy.partial(fresh.failed)}</p>{/if}
    {#if sellers?.length}
      <table class="table"><thead><tr><th>{t.market.buy.station}</th><th class="num">{t.market.price}</th><th class="num">{t.market.buy.total}</th><th></th></tr></thead><tbody>
        {#each shown as s, i (s.station)}
          {const system = $derived(game.graph.get(s.systemId)!)}
          <tr>
            <td><div><Sec value={system.security} /> <span class="bright">{system.name}</span> <span class="dim small">{s.jumps ? t.market.buy.jumps(s.jumps) : t.market.buy.here}</span>{#if system.band !== 'high'} <Score score={intel.scoreOf(system.index)} />{/if}</div>
              <div class="dim small">{names.get(s.station)?.name ?? '…'}</div></td>
            <td class="num">{price(s.cost / s.pieces)}{#if s.pieces < quantity}<div class="warn small">{t.market.buy.only(int(s.pieces))}</div>{/if}</td>
            <td class="num bright">{isk(s.cost)}{#if i === 0 && s.pieces === quantity}<div><span class="tag good">{t.market.hubs.lowest}</span></div>{/if}</td>
            <td class="num"><button class="btn" onclick={() => travel(s.systemId)} disabled={!s.jumps}>{t.market.buy.go}</button></td>
          </tr>
        {/each}
      </tbody></table>
      {#if sellers.length > SHOWN}<p class="dim small more">{t.market.buy.more(sellers.length - SHOWN)}</p>{/if}
    {:else if !failure}<p class="empty">{sellers ? t.market.buy.none : t.market.readingOrders}</p>{/if}
  </div>
</section>
