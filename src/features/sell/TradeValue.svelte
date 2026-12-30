<script lang="ts">
  /** Valore del bottino per uno scambio tra giocatori: subito, split, in vendita e percentuale per i buyback. */
  import { bulkPrices, type BulkPrice } from '../../lib/api/fuzzwork.ts';
  import { HUBS } from '../../lib/config.ts';
  import { buyback, cargoValue } from '../../lib/domain/appraisal.ts';
  import type { CargoLine } from '../../lib/domain/market.ts';
  import { t } from '../../lib/i18n/index.ts';
  import { game } from '../../lib/state/game.svelte.ts';
  import { notify } from '../../lib/state/notices.svelte.ts';
  import { settings } from '../../lib/state/settings.svelte.ts';
  import { int, isk, price } from '../../lib/ui/format.ts';
  import Help from '../../lib/ui/Help.svelte';
  import Icon from '../../lib/ui/Icon.svelte';
  import TradePrices from './TradePrices.svelte';

  const { lines }: { lines: CargoLine[] } = $props();
  /** Attende che si finisca di incollare. */
  const PAUSE = 400;

  const hub = $derived(HUBS.find((h) => h.name === settings.marketHub) ?? HUBS[0]);
  const types = $derived([...new Set(lines.map((l) => l.typeId))].sort((a, b) => a - b));
  const key = $derived(`${hub.station}:${types.join()}`);
  let prices = $state.raw<{ key: string; list: Record<number, BulkPrice> } | undefined>();
  let failure = $state('');
  const value = $derived(prices?.key === key ? cargoValue(lines, prices.list) : undefined);
  const percent = $derived(Math.max(0, Number(settings.tradePercent) || 0));
  const offer = $derived(value && t.sell.trade.offer(int(percent), isk(buyback(value, percent))));

  $effect(() => {
    const [station, ids, current] = [hub.station, types, key];
    if (!ids.length) return;
    let valid = true;
    failure = '';
    const timer = setTimeout(() => bulkPrices(station, ids).then(
      (list) => { if (valid) prices = { key: current, list }; },
      (e) => { if (valid) failure = e instanceof Error ? e.message : String(e); },
    ), PAUSE);
    return () => { valid = false; clearTimeout(timer); };
  });

  async function copy() {
    if (!value || !offer) return;
    const rows = value.lines.map((l) => t.sell.trade.row(game.typeName(l.typeId), int(l.quantity), price(l.price.split), isk(l.price.split * l.quantity)));
    await navigator.clipboard.writeText(t.sell.trade.summary(hub.name, rows, isk(value.buy), isk(value.split), isk(value.sell), offer));
    notify(t.sell.trade.copied, 'good');
  }
</script>

{#if lines.length}
  <div class="trade-value stack">
    <div class="row"><h3 class="grow">{t.sell.trade.title} <Help about="tradeValue" /></h3>
      <select class="input" aria-label={t.sell.trade.hub} bind:value={settings.marketHub}>{#each HUBS as h (h.name)}<option>{h.name}</option>{/each}</select></div>
    {#if failure}<p class="note bad">{t.sell.trade.failed(failure)}</p>
    {:else if !value}<p class="dim small">{t.sell.trade.reading}</p>
    {:else}
      <TradePrices now={isk(value.buy)} split={isk(value.split)} listed={isk(value.sell)} />
      <div class="row"><label class="field percent"><span>{t.sell.trade.percent}</span><input class="input" type="number" min="0" max="200" step="1" bind:value={settings.tradePercent} /></label><span class="grow">{offer}</span></div>
      {#if value.unreliable}<p class="note warn small">{t.sell.trade.unreliable(value.unreliable)}</p>{/if}
      {#if value.missing.length}<p class="dim small">{t.sell.trade.missing(value.missing.length)}</p>{/if}
      <button class="btn" onclick={copy} disabled={!value.lines.length}><Icon name="copy" />{t.sell.trade.copy}</button>
    {/if}
  </div>
{/if}
