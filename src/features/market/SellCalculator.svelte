<script lang="ts">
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
  const buyers = $derived(current ? compareSales(current) : []);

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
  <header><h2 class="grow">Quanto ci guadagni <Help about="selling" /></h2><span class="dim small">Netto, tasse già tolte</span></header>
  <div class="body flush">
  <div class="options">
    <label class="field"><span>Quanti ne vuoi vendere{quantity ? ` · ${dec(quantity * game.typeVolume(item))} m³` : ''}</span><input class="input" type="number" min="1" step="1" placeholder="Es. 300000" bind:value={market.quantity} /></label>
    <div class="field"><span>Parti da</span><SystemSearch value={origin} placeholder="Sistema attuale" onpick={(s) => (cargo.origin = s.id)} /></div>
    <SaleOptions />
  </div>
  {#if failure}<p class="note bad">Confronto non riuscito: {failure}</p>
  {:else if !quantity}<p class="empty">Scrivi quanti pezzi hai: confronto gli hub e i mercati vicini a te.</p>
  {:else}<BuyerList {buyers} empty={current ? 'Nessuno lo compra a un prezzo onesto. Prova ad aumentare l\'attesa.' : 'Confronto i mercati…'} ontravel={(b) => travelTo(b, origin!.index)} />{/if}
  </div>
</section>
