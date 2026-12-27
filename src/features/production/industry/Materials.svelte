<script lang="ts">
  import { t } from '../../../lib/i18n/index.ts';
  import { game } from '../../../lib/state/game.svelte.ts';
  import { int, isk, price } from '../../../lib/ui/format.ts';
  import TypeIcon from '../../../lib/ui/TypeIcon.svelte';
  import { openItem } from '../../market/market.svelte.ts';
  import type { Calculation } from './calculator.svelte.ts';

  const { calc }: { calc: Calculation } = $props();
  const volume = $derived(calc.lines.reduce((sum, l) => sum + l.quantity * game.typeVolume(l.type), 0));
</script>

<section class="panel materials">
  <header><h2 class="grow">{t.industry.panels.materials}</h2><span class="dim small">{int(Math.ceil(volume))} m³</span></header>
  <div class="body flush">
    <table class="table"><thead><tr><th>{t.industry.materials.item}</th><th class="num">{t.industry.materials.quantity}</th><th class="num">{t.industry.materials.price}</th><th class="num">{t.industry.materials.total}</th></tr></thead><tbody>
      {#each calc.lines as line (line.type)}
        {const name = $derived(game.typeName(line.type))}
        <tr>
          <td><span class="row"><TypeIcon id={line.type} {name} size={22} />{#if game.item(line.type)}<button class="link" onclick={() => openItem(line.type)}>{name}</button>{:else}{name}{/if}</span></td>
          <td class="num">{int(line.quantity)}</td>
          {#if line.price === undefined}<td class={['num', calc.loading ? 'dim' : 'warn']} colspan="2">{calc.loading ? '…' : t.industry.materials.noPrice}</td>
          {:else}<td class="num">{price(line.price)}</td><td class="num bright">{isk(line.total!)}</td>{/if}
        </tr>
      {/each}
      <tr class="sum"><td colspan="3">{t.industry.materials.sum}</td><td class={['num', calc.materials === undefined && !calc.loading ? 'warn' : 'bright']}>{calc.loading ? '…' : calc.materials === undefined ? t.industry.incomplete : isk(calc.materials)}</td></tr>
    </tbody></table>
  </div>
</section>
