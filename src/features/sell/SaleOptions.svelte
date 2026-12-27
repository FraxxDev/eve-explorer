<script lang="ts">
  import { salesTax } from '../../lib/domain/market.ts';
  import { brokerFee } from '../../lib/domain/selling.ts';
  import { pilot } from '../../lib/state/pilot.svelte.ts';
  import { settings } from '../../lib/state/settings.svelte.ts';
  import { dec } from '../../lib/ui/format.ts';
  import Help from '../../lib/ui/Help.svelte';
  import { WAITS } from './find-buyers.ts';
</script>

<label class="field"><span>Quanto puoi aspettare: <b class="bright">{WAITS[settings.saleWait].label}</b> <Help about="saleWait" /></span><input type="range" min="0" max={WAITS.length - 1} bind:value={settings.saleWait} /></label>
<label class="field"><span>Dividi il carico: <b class="bright">{settings.saleStops === 1 ? 'no, un solo mercato' : `fino a ${settings.saleStops} mercati`}</b> <Help about="saleStops" /></span><input type="range" min="1" max="3" bind:value={settings.saleStops} /></label>
<label class="field"><span>Skill Accounting: <b class="bright">{settings.accounting}</b> (tassa {dec(salesTax(settings.accounting) * 100)}%) <Help about="accounting" /></span><input type="range" min="0" max="5" bind:value={settings.accounting} disabled={!!pilot.skills} /></label>
{#if settings.saleWait > 0}
  <label class="field"><span>Skill Broker Relations: <b class="bright">{settings.broker}</b> (commissione {dec(brokerFee(settings.broker) * 100)}%) <Help about="broker" /></span><input type="range" min="0" max="5" bind:value={settings.broker} disabled={!!pilot.skills} /></label>
{/if}
<div class="row"><label class="switch"><input type="checkbox" bind:checked={settings.allowLowsecSale} /> Includi stazioni in lowsec</label><Help about="lowsec" /></div>
