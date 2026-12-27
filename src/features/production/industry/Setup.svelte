<script lang="ts">
  import { HUBS } from '../../../lib/config.ts';
  import type { ProductionData } from '../../../lib/data/types.ts';
  import { bandOf } from '../../../lib/domain/graph.ts';
  import { MAX_ME, MAX_TE } from '../../../lib/domain/industry.ts';
  import { salesTax } from '../../../lib/domain/market.ts';
  import { brokerFee } from '../../../lib/domain/selling.ts';
  import { t } from '../../../lib/i18n/index.ts';
  import { settings } from '../../../lib/state/settings.svelte.ts';
  import { dec } from '../../../lib/ui/format.ts';
  import Help from '../../../lib/ui/Help.svelte';
  import SystemSearch from '../../../lib/ui/SystemSearch.svelte';
  import { choice, type Calculation } from './calculator.svelte.ts';
  import { nameOf } from './names.ts';
  import ProductSearch from './ProductSearch.svelte';
  import SkillSlider from './SkillSlider.svelte';
  import { levelOf } from './skills.ts';

  const { data, calc }: { data: ProductionData; calc: Calculation } = $props();
  const PLACES = ['station', 'complex', 'structure'] as const;
  const recipe = $derived(choice.recipe);
  /** Alcuni oggetti si ottengono da più progetti. */
  const recipes = $derived(recipe ? data.blueprints.filter((b) => b.output[0] === recipe.output[0]) : []);
</script>

<section class="panel setup">
  <header><h2 class="grow">{t.industry.panels.setup} <Help about="industryCalculator" /></h2></header>
  <div class="body">
    <div class="field"><span>{t.industry.setup.product}</span><ProductSearch {data} value={recipe} onpick={(b) => choice.pick(b)} /></div>
    {#if !recipe}<p class="dim">{t.industry.setup.hint}</p>
    {:else}
      {#if recipes.length > 1}
        <label class="field"><span>{t.industry.setup.recipe}</span><select class="input" value={recipe.id} onchange={(e) => (choice.recipe = recipes.find((b) => b.id === Number(e.currentTarget.value)))}>{#each recipes as b, i (b.id)}<option value={b.id}>{i + 1}. {nameOf(data, b.id)}</option>{/each}</select></label>
      {/if}
      <div class="fields">
        <label class="field"><span>{t.industry.setup.runs}</span><input class="input" type="number" min="1" step="1" bind:value={choice.runs} /></label>
        {#if !calc.reaction}
          <label class="field"><span>{t.industry.setup.me} <Help about="industryResearch" /></span><input class="input" type="number" min="0" max={MAX_ME} step="1" bind:value={choice.me} /></label>
          <label class="field"><span>{t.industry.setup.te}</span><input class="input" type="number" min="0" max={MAX_TE} step="2" bind:value={choice.te} /></label>
        {/if}
      </div>
      <div class="fields wide">
        <div class="field"><span>{t.industry.setup.system}{calc.index === undefined ? '' : ` · ${t.industry.setup.index(dec(calc.index * 100))}`} <Help about="industryIndex" /></span><SystemSearch value={calc.system} onpick={(s) => (settings.industrySystem = s.id)} /></div>
        {#if !calc.reaction}<label class="field"><span>{t.industry.setup.place}</span><select class="input" bind:value={settings.industryPlace}>{#each PLACES as place (place)}<option value={place}>{t.industry.setup.places[place]}</option>{/each}</select></label>{/if}
        <label class="field"><span>{t.industry.setup.hub}</span><select class="input" bind:value={settings.marketHub}>{#each HUBS as hub (hub.name)}<option>{hub.name}</option>{/each}</select></label>
        <label class="field"><span>{t.industry.setup.buying} <Help about="industryBuying" /></span><select class="input" bind:value={settings.industryBuying}><option value="now">{t.industry.setup.buyNow}</option><option value="order">{t.industry.setup.buyOrder}</option></select></label>
        {#if calc.place !== 'station'}
          <label class="field"><span>{t.industry.setup.tax} <Help about="industryStructure" /></span><input class="input" type="number" min="0" max="100" step="0.1" bind:value={settings.industryTax} /></label>
          <label class="field"><span>{t.industry.setup.discount}</span><input class="input" type="number" min="0" max="100" step="0.1" bind:value={settings.industryDiscount} /></label>
        {/if}
      </div>
      {#if calc.reaction && calc.system && bandOf(calc.system.security) === 'high'}<p class="note warn">{t.industry.setup.reactionHighsec}</p>{/if}
      <div class="fields wide">
        {#if !calc.reaction}
          <SkillSlider skill="industrySkill" label={t.industry.setup.industry} />
          <SkillSlider skill="industryAdvanced" label={t.industry.setup.advanced} />
        {/if}
        <SkillSlider skill="accounting" label={t.sell.options.accounting} note={t.sell.options.tax(dec(salesTax(levelOf('accounting')) * 100))} about="accounting" />
        <SkillSlider skill="broker" label={t.sell.options.broker} note={t.sell.options.fee(dec(brokerFee(levelOf('broker')) * 100))} about="broker" />
      </div>
      <label class="switch"><input type="checkbox" bind:checked={settings.industryAlpha} /> {t.industry.setup.alpha}</label>
    {/if}
  </div>
</section>
