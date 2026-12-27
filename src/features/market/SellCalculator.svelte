<script lang="ts">
  import { t } from '../../lib/i18n/index.ts';
  import { game } from '../../lib/state/game.svelte.ts';
  import { pilot } from '../../lib/state/pilot.svelte.ts';
  import { settings } from '../../lib/state/settings.svelte.ts';
  import { dec } from '../../lib/ui/format.ts';
  import Help from '../../lib/ui/Help.svelte';
  import SystemSearch from '../../lib/ui/SystemSearch.svelte';
  import BuyerList from '../sell/BuyerList.svelte';
  import { cargo } from '../sell/cargo.svelte.ts';
  import { compareSales, loadMarkets, waitDays, type Markets } from '../sell/find-buyers.ts';
  import SaleOptions from '../sell/SaleOptions.svelte';
  import SplitNote from '../sell/SplitNote.svelte';
  import { travelTo } from '../sell/travel.ts';
  import { market } from './market.svelte.ts';

  const { item, tick }: { item: number; tick: number } = $props();
  /** Attende che si finisca di scrivere. */
  const PAUSE = 400;

  let markets = $state.raw<Markets | undefined>();
  let failure = $state('');
  const quantity = $derived(Math.max(0, Math.floor(market.quantity ?? 0)));
  const origin = $derived(game.graph.get(cargo.origin ?? pilot.systemId ?? settings.startSystem));
  const patient = $derived(waitDays() > 0);
  const current = $derived(quantity && markets?.cargo[0].typeId === item && markets.cargo[0].quantity === quantity ? markets : undefined);
  const result = $derived(current && compareSales(current));

  $effect(() => {
    void [tick, patient, settings.allowLowsecSale];
    if (!quantity || !origin) return;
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

<section class="panel calculator">
  <header><h2 class="grow">{t.market.panels.calculator} <Help about="selling" /></h2><span class="dim small">{t.market.calculator.netHint}</span></header>
  <div class="body flush">
  <div class="options">
    <label class="field"><span>{t.market.calculator.quantity}{quantity ? ` · ${dec(quantity * game.typeVolume(item))} m³` : ''}</span><input class="input" type="number" min="1" step="1" placeholder={t.market.calculator.example} bind:value={market.quantity} /></label>
    <div class="field"><span>{t.market.calculator.from}</span><SystemSearch value={origin} placeholder={t.market.currentSystem} onpick={(s) => (cargo.origin = s.id)} /></div>
    <SaleOptions />
  </div>
  {#if failure}<p class="note bad">{t.market.calculator.failed(failure)}</p>
  {:else if !quantity}<p class="empty">{t.market.calculator.askQuantity}</p>
  {:else}{#if result}<SplitNote {result} />{/if}<BuyerList buyers={result?.buyers ?? []} empty={current ? t.market.calculator.noBuyers : t.market.calculator.comparing} ontravel={(b) => travelTo(b, origin!.index)} />{/if}
  </div>
</section>
