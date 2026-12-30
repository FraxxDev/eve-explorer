<script lang="ts">
  import { t } from '../../lib/i18n/index.ts';
  import { splitFor } from '../../lib/domain/appraisal.ts';
  import { changesSince, type SaleQuery } from '../../lib/domain/selling.ts';
  import { game } from '../../lib/state/game.svelte.ts';
  import { pilot } from '../../lib/state/pilot.svelte.ts';
  import { rulesOf } from '../../lib/state/roads.ts';
  import { settings } from '../../lib/state/settings.svelte.ts';
  import { dec, int, isk, price } from '../../lib/ui/format.ts';
  import Help from '../../lib/ui/Help.svelte';
  import SystemSearch from '../../lib/ui/SystemSearch.svelte';
  import BuyerList from '../sell/BuyerList.svelte';
  import { cargo } from '../sell/cargo.svelte.ts';
  import { compareSales, loadMarkets, waitDays, type Markets } from '../sell/find-buyers.ts';
  import SaleOptions from '../sell/SaleOptions.svelte';
  import SplitNote from '../sell/SplitNote.svelte';
  import TradePrices from '../sell/TradePrices.svelte';
  import { travelTo } from '../sell/travel.ts';
  import type { ItemData } from './item.svelte.ts';
  import { market } from './market.svelte.ts';

  const { item, tick, data }: { item: number; tick: number; data: ItemData } = $props();
  /** Attende che si finisca di scrivere. */
  const PAUSE = 400;

  let markets = $state.raw<Markets | undefined>();
  let failure = $state('');
  const quantity = $derived(Math.max(0, Math.floor(market.quantity ?? 0)));
  const origin = $derived(game.graph.get(cargo.origin ?? pilot.systemId ?? settings.startSystem));
  const patient = $derived(waitDays() > 0);
  const query = $derived<SaleQuery | undefined>(quantity && origin ? { cargo: [{ typeId: item, quantity }], origin: origin.index, lowsec: settings.allowLowsecSale, roads: rulesOf('cargo') } : undefined);
  const current = $derived(markets && query && !changesSince(markets, query).length ? markets : undefined);
  /** La scelta della strada sta in "Compra vicino", nella stessa pagina: qui torna solo se quella scheda è nascosta. */
  const roadsElsewhere = $derived(!settings.docks.market?.hidden?.includes('buy'));
  const result = $derived(current && compareSales(current));
  /** Prezzo medio consumando gli ordini dell'hub scelto, per uno scambio tra giocatori. */
  const trade = $derived(quantity && data.book ? splitFor(data.book, quantity) : undefined);

  $effect(() => {
    void [tick, patient];
    if (!query || !origin) return;
    const line = { typeId: item, name: game.typeName(item), quantity };
    const from = origin.index;
    let valid = true;
    failure = '';
    const timer = setTimeout(() => loadMarkets([line], from).then(
      (result) => { if (valid) markets = result; },
      (e) => { if (valid) failure = e instanceof Error ? e.message : String(e); },
    ), PAUSE);
    return () => { valid = false; clearTimeout(timer); };
  });
</script>

{#snippet road()}<p class="dim small wide-row">{t.explore.roads.summary(rulesOf('cargo'))}. {t.market.calculator.roadElsewhere}</p>{/snippet}

<section class="panel calculator">
  <header><h2 class="grow">{t.market.panels.calculator} <Help about="selling" /></h2><span class="dim small">{t.market.calculator.netHint}</span></header>
  <div class="body flush">
  <div class="options">
    <label class="field"><span>{t.market.calculator.quantity}{quantity ? ` · ${dec(quantity * game.typeVolume(item))} m³` : ''}</span><input class="input" type="number" min="1" step="1" placeholder={t.market.calculator.example} bind:value={market.quantity} /></label>
    <div class="field"><span>{t.market.calculator.from}</span><SystemSearch value={origin} placeholder={t.market.currentSystem} onpick={(s) => (cargo.origin = s.id)} /></div>
    <SaleOptions roads={roadsElsewhere ? road : undefined} />
  </div>
  {#if trade}
    <div class="trade-split">
      <p class="dim small">{t.market.calculator.trade(market.hub.name, int(quantity))} <Help about="split" /></p>
      <TradePrices now={price(trade.buy)} split={trade.short ? price(trade.split) : `${price(trade.split)} · ${isk(trade.split * quantity)}`} listed={price(trade.sell)} nowLabel={t.market.calculator.now} listedLabel={t.market.calculator.listed} />
      {#if trade.short}<p class="note warn small">{t.market.calculator.short(int(trade.buyFilled), int(trade.sellFilled))}</p>{/if}
      {#if trade.wide}<p class="note warn small">{t.market.calculator.wide}</p>{/if}
    </div>
  {/if}
  {#if failure}<p class="note bad">{t.market.calculator.failed(failure)}</p>
  {:else if !quantity}<p class="empty">{t.market.calculator.askQuantity}</p>
  {:else}{#if result}<SplitNote {result} />{/if}<BuyerList buyers={result?.buyers ?? []} empty={result?.cutOff ? t.sell.cutOff : current ? t.market.calculator.noBuyers : t.market.calculator.comparing} ontravel={(b) => travelTo(b, origin!.index)} />{/if}
  </div>
</section>
