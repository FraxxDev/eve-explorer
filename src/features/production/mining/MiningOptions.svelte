<script lang="ts">
  import { HUBS } from '../../../lib/config.ts';
  import { salesTax } from '../../../lib/domain/market.ts';
  import { brokerFee } from '../../../lib/domain/selling.ts';
  import { t } from '../../../lib/i18n/index.ts';
  import { settings } from '../../../lib/state/settings.svelte.ts';
  import { dec } from '../../../lib/ui/format.ts';
  import Help from '../../../lib/ui/Help.svelte';
  import SkillSlider from '../industry/SkillSlider.svelte';
  import { levelOf } from '../industry/skills.ts';
  import type { OreValues } from './values.svelte.ts';

  const { values }: { values: OreValues } = $props();
</script>

<section class="panel">
  <header><h2 class="grow">{t.mining.panels.options}</h2></header>
  <div class="body stack">
    <label class="field"><span>{t.mining.options.hub}</span><select class="input" bind:value={settings.marketHub}>{#each HUBS as hub (hub.name)}<option>{hub.name}</option>{/each}</select></label>
    <label class="field"><span>{t.mining.options.sale}</span><select class="input" bind:value={settings.miningSale}><option value="now">{t.mining.options.now}</option><option value="order">{t.mining.options.order}</option></select></label>
    <SkillSlider skill="accounting" label={t.sell.options.accounting} note={t.sell.options.tax(dec(salesTax(levelOf('accounting')) * 100))} about="accounting" />
    {#if settings.miningSale === 'order'}<SkillSlider skill="broker" label={t.sell.options.broker} note={t.sell.options.fee(dec(brokerFee(levelOf('broker')) * 100))} about="broker" />{/if}
    <h3>{t.mining.options.refining} <Help about="miningRefining" /></h3>
    <label class="field"><span>{t.mining.options.base}</span><input class="input" type="number" min="30" max="50" step="1" bind:value={settings.miningBase} /></label>
    <SkillSlider skill="miningReprocessing" label={t.mining.options.reprocessing} />
    <SkillSlider skill="miningEfficiency" label={t.mining.options.efficiency} />
    <label class="field"><span>{t.mining.options.processing} <b class="bright">{settings.miningProcessing}</b> <Help about="miningProcessing" /></span><input type="range" min="0" max="5" bind:value={settings.miningProcessing} /></label>
    <label class="field"><span>{t.mining.options.standing}</span><input class="input" type="number" min="-10" max="10" step="0.1" bind:value={settings.miningStanding} /></label>
    <p class="dim small">{t.mining.options.result(dec(values.yield * 100), dec(values.tax * 100))}</p>
  </div>
</section>
