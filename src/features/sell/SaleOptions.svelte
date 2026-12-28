<script lang="ts">
  import { t } from '../../lib/i18n/index.ts';
  import { salesTax } from '../../lib/domain/market.ts';
  import { brokerFee } from '../../lib/domain/selling.ts';
  import type { Snippet } from 'svelte';
  import { pilot } from '../../lib/state/pilot.svelte.ts';
  import { rulesOf } from '../../lib/state/roads.ts';
  import { settings } from '../../lib/state/settings.svelte.ts';
  import { dec } from '../../lib/ui/format.ts';
  import Help from '../../lib/ui/Help.svelte';
  import RoadChoice from '../../lib/ui/RoadChoice.svelte';
  import { WAITS } from './find-buyers.ts';

  /** Al posto della scelta della strada, quando si vede già in un'altra scheda. */
  const { roads }: { roads?: Snippet } = $props();
</script>

<label class="field"><span>{t.sell.options.wait} <b class="bright">{WAITS[settings.saleWait].label}</b> <Help about="saleWait" /></span><input type="range" min="0" max={WAITS.length - 1} bind:value={settings.saleWait} /></label>
<label class="field"><span>{t.sell.options.split} <b class="bright">{settings.saleStops === 1 ? t.sell.options.oneMarket : t.sell.options.upToMarkets(settings.saleStops)}</b> <Help about="saleStops" /></span><input type="range" min="1" max="3" bind:value={settings.saleStops} /></label>
<label class="field"><span>{t.sell.options.accounting} <b class="bright">{settings.accounting}</b> {t.sell.options.tax(dec(salesTax(settings.accounting) * 100))} <Help about="accounting" /></span><input type="range" min="0" max="5" bind:value={settings.accounting} disabled={!!pilot.skills} /></label>
{#if settings.saleWait > 0}
  <label class="field"><span>{t.sell.options.broker} <b class="bright">{settings.broker}</b> {t.sell.options.fee(dec(brokerFee(settings.broker) * 100))} <Help about="broker" /></span><input type="range" min="0" max="5" bind:value={settings.broker} disabled={!!pilot.skills} /></label>
{/if}
<div class="row"><label class="switch"><input type="checkbox" bind:checked={settings.allowLowsecSale} /> {t.sell.options.lowsec}</label><Help about="lowsec" /></div>
{#if roads}{@render roads()}{:else}<RoadChoice load="cargo" />{/if}
{#if settings.allowLowsecSale && rulesOf('cargo').style === 'high'}<p class="note small wide-row">{t.sell.options.lowsecOut}</p>{/if}
