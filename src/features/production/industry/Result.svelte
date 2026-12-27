<script lang="ts">
  import type { Outcome } from '../../../lib/domain/industry.ts';
  import { t } from '../../../lib/i18n/index.ts';
  import { game } from '../../../lib/state/game.svelte.ts';
  import { dec, duration, int, isk } from '../../../lib/ui/format.ts';
  import Help from '../../../lib/ui/Help.svelte';
  import TypeIcon from '../../../lib/ui/TypeIcon.svelte';
  import { openItem } from '../../market/market.svelte.ts';
  import { choice, type Calculation } from './calculator.svelte.ts';

  const { calc }: { calc: Calculation } = $props();
  const product = $derived(choice.recipe!.output[0]);
  const name = $derived(game.typeName(product));
  const ROWS = ['profit', 'perUnit', 'perHour'] as const;
  /** Da qui in su serve più di una settimana per vendere tutto. */
  const SLOW_DAYS = 7;
  const failure = $derived(calc.priceFailure || calc.costFailure);
  const waiting = $derived(!failure && (calc.loading || (calc.job === undefined && !calc.jobUnknown)));
</script>

{#snippet amount(value: number | undefined, unit = false)}
  {#if value !== undefined}<span class={value < 0 ? 'bad' : 'good'}>{unit && Math.abs(value) < 1000 ? dec(value) : isk(value)}</span>
  {:else}<span class="dim">{waiting ? '…' : '–'}</span>{/if}
{/snippet}
{#snippet cost(value: number | undefined)}
  {#if value !== undefined}{isk(value)}{:else if waiting}<span class="dim">…</span>{:else}<span class="warn">{t.industry.incomplete}</span>{/if}
{/snippet}

<section class="panel result">
  <header><h2 class="grow">{t.industry.panels.result} <Help about="industryProfit" /></h2></header>
  <div class="body flush">
    <div class="product"><TypeIcon id={product} {name} size={32} /><div class="grow"><button class="link bright" onclick={() => openItem(product)}>{name}</button><div class="dim small">{t.industry.result.makes(calc.units, int(calc.units), duration(calc.seconds * 1000))}{calc.reaction ? ` ${t.industry.result.noBonus}` : ''}</div></div></div>
    {#if failure}<div class="note bad">{t.industry.unavailable(failure)} <button class="link" onclick={calc.retry}>{t.industry.retry}</button></div>{/if}
    <table class="table"><tbody>
      <tr><td>{t.industry.result.materials}</td><td class="num">{@render cost(calc.materials)}</td></tr>
      {#if calc.buyFee && calc.materials !== undefined}<tr><td>{t.industry.result.buyFee}</td><td class="num">{isk(calc.materials * calc.buyFee)}</td></tr>{/if}
      <tr><td>{t.industry.result.job} <Help about="industryCost" /></td><td class="num">{@render cost(calc.job)}</td></tr>
      <tr class="sum"><td>{t.industry.result.costs}</td><td class="num bright">{@render cost(calc.costs)}</td></tr>
    </tbody></table>
    <table class="table"><thead><tr><th></th><th class="num">{t.industry.result.now}</th><th class="num">{t.industry.result.order}</th></tr></thead><tbody>
      <tr><td>{t.industry.result.income}</td>{#each [calc.now, calc.order] as way, i (i)}<td class="num">{way.income === undefined ? (waiting ? '…' : '–') : isk(way.income)}</td>{/each}</tr>
      {#each ROWS as row (row)}
        <tr class={{ sum: row === 'profit' }}><td>{t.industry.result[row]}</td>{#each [calc.now, calc.order] as way, i (i)}<td class="num">{@render amount((way as Outcome)[row], row === 'perUnit')}</td>{/each}</tr>
      {/each}
    </tbody></table>
    {#if !waiting && !failure}
      {#if calc.missing.length}<p class="note warn">{t.industry.result.missing(calc.hub.name, calc.missing.map(game.typeName).join(', '))}</p>{/if}
      {#if calc.jobUnknown}<p class="note warn">{t.industry.result.jobUnknown}</p>{/if}
      {#if calc.now.income === undefined}<p class="note warn">{t.industry.result.noBuyers(calc.hub.name)}</p>
      {:else if calc.shortDemand !== undefined}<p class="note warn">{t.industry.result.shortDemand(calc.hub.name, int(calc.shortDemand), int(calc.units))}</p>{/if}
      {#if calc.order.income === undefined}<p class="note warn">{t.industry.result.noSellers(calc.hub.name)}</p>{/if}
      {#if calc.days === Infinity}<p class="note warn">{t.industry.result.noTrades}</p>
      {:else if calc.days !== undefined && calc.days > SLOW_DAYS}<p class="note warn">{t.industry.result.slow(int(calc.days))}</p>{/if}
    {/if}
  </div>
</section>
