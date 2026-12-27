<script lang="ts">
  /** Confronta tutti i prodotti: quanto rende lavorarli e quanto valgono le risorse da cui nascono. */
  import { customsTax, planetsFor, rawPerUnit, tierOf } from '../../../lib/domain/planets.ts';
  import { t } from '../../../lib/i18n/index.ts';
  import { game } from '../../../lib/state/game.svelte.ts';
  import { settings } from '../../../lib/state/settings.svelte.ts';
  import { isk } from '../../../lib/ui/format.ts';
  import Help from '../../../lib/ui/Help.svelte';
  import { planner, saleFee } from './planner.svelte.ts';

  /** Risorse grezze su cui si confrontano i prodotti. */
  const RAW = 10_000;
  type Order = 'raw' | 'factory' | 'name';
  let tier = $state(2);
  let order = $state<Order>('raw');

  const rows = $derived.by(() => {
    const { recipes, market } = planner;
    const rate = (settings.planetsTax || 0) / 100;
    return [...recipes].filter(([type]) => tierOf(type, recipes) === tier).map(([type, { inputs, output, time }]) => {
      const price = market.sell(type);
      const each = price && price * (1 - saleFee()) - customsTax(type, recipes, rate, 'out');
      const costs = inputs.map(([input, amount]) => (recipes.has(input) ? (market.buy(input) ?? NaN) + customsTax(input, recipes, rate, 'in') : NaN) * amount);
      const cost = costs.reduce((a, b) => a + b, 0);
      return {
        type, name: game.typeName(type), alone: planetsFor(type, recipes).length > 0,
        raw: each && (each / rawPerUnit(type, recipes)) * RAW,
        factory: each && Number.isFinite(cost) ? ((each * output[1] - cost) * 3600) / time : undefined,
      };
    }).sort((a, b) => (order === 'name' ? a.name.localeCompare(b.name) : (b[order] ?? -Infinity) - (a[order] ?? -Infinity)));
  });
  const COLUMNS = [['name', t.planets.products.name], ['raw', t.planets.products.raw], ['factory', t.planets.products.factory]] as const;
</script>

<section class="panel products">
  <header><h2 class="grow">{t.planets.panels.products} <Help about="planetProducts" /></h2></header>
  <div class="body flush">
    <div class="row levels" role="group" aria-label={t.planets.products.tiers}>{#each [1, 2, 3, 4] as n (n)}<button class={['btn', { on: tier === n }]} aria-pressed={tier === n} onclick={() => (tier = n)}>{t.planets.tier(n)}</button>{/each}</div>
    <table class="table"><thead><tr>{#each COLUMNS as [key, label] (key)}<th class={{ num: key !== 'name' }} aria-sort={order === key ? (key === 'name' ? 'ascending' : 'descending') : undefined}><button class={['link', { bright: order === key }]} onclick={() => (order = key)}>{label}</button></th>{/each}</tr></thead><tbody>
      {#each rows as r (r.type)}
        <tr class={{ on: r.type === planner.product }}><td><button class="link" onclick={() => planner.choose(r.type)}>{r.name}</button>{#if r.alone} <span class="tag" title={t.planets.products.aloneHint}>{t.planets.products.alone}</span>{/if}</td>
          <td class="num">{r.raw === undefined ? '–' : isk(r.raw)}</td>
          <td class={['num', r.factory === undefined ? 'dim' : r.factory > 0 ? 'good' : 'bad']}>{r.factory === undefined ? '–' : isk(r.factory)}</td></tr>
      {/each}
    </tbody></table>
  </div>
</section>
