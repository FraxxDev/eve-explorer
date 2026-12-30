<script lang="ts">
  import { t } from '../../lib/i18n/index.ts';
  import Rich from '../../lib/ui/Rich.svelte';
  import { untrack } from 'svelte';
  import Help from '../../lib/ui/Help.svelte';
  import './sell.css';
  import { getCargo } from '../../lib/api/character.ts';
  import { parseCargo } from '../../lib/domain/market.ts';
  import { game } from '../../lib/state/game.svelte.ts';
  import { notify, notifyError } from '../../lib/state/notices.svelte.ts';
  import { pilot } from '../../lib/state/pilot.svelte.ts';
  import { rulesOf } from '../../lib/state/roads.ts';
  import { route } from '../../lib/state/route.svelte.ts';
  import { settings } from '../../lib/state/settings.svelte.ts';
  import { dec, int } from '../../lib/ui/format.ts';
  import Dock from '../../lib/ui/Dock.svelte';
  import Icon from '../../lib/ui/Icon.svelte';
  import SystemSearch from '../../lib/ui/SystemSearch.svelte';
  import BuyerList from './BuyerList.svelte';
  import { cargo } from './cargo.svelte.ts';
  import { compareSales, waitDays } from './find-buyers.ts';
  import LeftOut from './LeftOut.svelte';
  import { sale } from './sale.svelte.ts';
  import SaleOptions from './SaleOptions.svelte';
  import SplitNote from './SplitNote.svelte';
  import StaleNote from './StaleNote.svelte';
  import TradeValue from './TradeValue.svelte';
  import { travelTo } from './travel.ts';

  const { markets, searching, progress } = $derived(sale);
  const result = $derived(markets && compareSales(markets));

  const parsed = $derived(parseCargo(cargo.text, game.typeId, game.isShipGroup));
  const volume = $derived(parsed.lines.reduce((sum, l) => sum + game.typeVolume(l.typeId) * l.quantity, 0));
  const origin = $derived(game.graph.get(cargo.origin ?? pilot.systemId ?? 0)
    ?? game.graph.systems[route.path.at(-1) ?? -1] ?? game.graph.get(settings.startSystem));

  async function readShip() {
    try {
      const items = await getCargo(pilot.access!);
      cargo.text = items.map((i) => `${game.typeName(i.typeId)}\t${i.quantity}`).join('\n');
      if (!items.length) notify(t.sell.loot.emptyCargo, 'warn');
    } catch (error) {
      notifyError(error, t.sell.loot.readingCargo);
    }
  }

  const query = $derived(origin && { cargo: parsed.lines, origin: origin.index, lowsec: settings.allowLowsecSale, roads: rulesOf('cargo') });
  const search = () => origin && void sale.search(parsed.lines, origin.index);

  // Per stimare gli ordini serve lo storico, che si scarica solo se si accetta di aspettare.
  $effect(() => {
    if (waitDays() > 0 && markets && !markets.withHistory) untrack(search);
  });
</script>

{#snippet loot()}
  <section class="panel loot">
    <header><h2>{t.sell.loot.title} <Help about="cargo" /></h2></header>
    <div class="body stack">
      <p class="dim"><Rich text={t.sell.loot.howTo} /></p>
      <textarea class="input" bind:value={cargo.text} placeholder={'Logic Circuit\t12\nIntact Armor Plates\t8'} aria-label={t.sell.loot.cargoLabel} spellcheck="false"></textarea>
      {#if pilot.session}<button class="btn" onclick={readShip}><Icon name="download" />{t.sell.loot.readShip}</button>{/if}
      {#if parsed.rows}<p class="dim small">{t.sell.loot.rows(parsed.rows, int(parsed.rows))} · {t.sell.loot.items(parsed.lines.length, int(parsed.lines.length))} {t.sell.loot.toSell} · {dec(volume)} m³</p>{/if}
      <LeftOut {parsed} />
      <div class="field"><span>{t.sell.loot.youAreIn}</span><SystemSearch value={origin} placeholder={t.sell.loot.currentSystem} onpick={(s) => (cargo.origin = s.id)} /></div>
      <SaleOptions />
      <button class="btn primary" onclick={search} disabled={searching || !parsed.lines.length || !origin}>{searching ? progress : t.sell.loot.find}</button>
      <TradeValue lines={parsed.lines} />
    </div>
  </section>
{/snippet}

{#snippet results()}
  <section class="panel">
    <header><h2 class="grow">{t.sell.title} <Help about="selling" /></h2><span class="dim small">{t.sell.netHint}</span></header>
    <div class="body flush">{#if markets && query && !searching}<StaleNote {markets} {query} onrefresh={search} />{/if}{#if result}<SplitNote {result} />{/if}<BuyerList buyers={result?.buyers ?? []} empty={result?.cutOff ? t.sell.cutOff : markets ? t.sell.noBuyers : t.sell.pasteToCompare} ontravel={(b) => travelTo(b, markets!.origin)} /></div>
  </section>
{/snippet}

<Dock page="sell" columns={[{ width: 340, panels: [{ id: 'loot' }] }, { panels: [{ id: 'results' }] }]} panels={[
  { id: 'loot', title: t.sell.loot.title, view: loot, min: 260 },
  { id: 'results', title: t.sell.title, view: results, min: 200 },
]} />
