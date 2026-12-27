<script lang="ts">
  /** Progetta una colonia: cosa ci sta, cosa produce, dove si blocca e quanto rende. */
  import { HUBS } from '../../../lib/config.ts';
  import { MARKET_SHARE } from '../../../lib/domain/selling.ts';
  import { customsTax, MAX_HEADS, tierOf } from '../../../lib/domain/planets.ts';
  import { t } from '../../../lib/i18n/index.ts';
  import { game } from '../../../lib/state/game.svelte.ts';
  import { pilot } from '../../../lib/state/pilot.svelte.ts';
  import { settings } from '../../../lib/state/settings.svelte.ts';
  import { dec, int, isk } from '../../../lib/ui/format.ts';
  import Help from '../../../lib/ui/Help.svelte';
  import TypeIcon from '../../../lib/ui/TypeIcon.svelte';
  import { openItem } from '../../market/market.svelte.ts';
  import { dailyVolume, hub, planner, saleFee } from './planner.svelte.ts';

  /** Skill che decide il livello massimo della Command Center. */
  const UPGRADES = 2505;
  const { recipes, plan, usage, flow, money } = $derived(planner);
  const tiers = $derived([1, 2, 3, 4].map((tier) => ({ tier, products: [...recipes.keys()].filter((p) => tierOf(p, recipes) === tier).sort((a, b) => game.typeName(a).localeCompare(game.typeName(b))) })));
  const trained = $derived(pilot.skills?.[UPGRADES]);
  const made = $derived(flow.exports.find(([type]) => type === planner.product)?.[1] ?? 0);
  const haul = $derived(24 * [...flow.exports, ...flow.imports].reduce((sum, [type, amount]) => sum + amount * game.typeVolume(type), 0));
  const daily = $derived(money.net * 24);
  const edited = $derived(Object.keys(planner.counts).length > 0);

  let traded = $state<{ product: number; amount: number } | undefined>();
  $effect(() => {
    const { product } = planner;
    dailyVolume(hub().region, product).then((amount) => { if (product === planner.product) traded = { product, amount }; }, () => (traded = undefined));
  });
  const crowded = $derived(traded?.product === planner.product && made * 24 > traded.amount * MARKET_SHARE);

  const set = (resource: number, change: Partial<{ perHour: number; heads: number }>) => (planner.yields[resource] = { ...planner.yieldOf(resource), ...change });
  const number = (event: Event & { currentTarget: HTMLInputElement }) => Math.max(0, event.currentTarget.valueAsNumber || 0);
</script>

{#snippet meter(label: string, used: number, max: number, unit: string)}
  <div class={['meter', { over: used > max }]}><div class="row"><span class="grow">{label}</span><b>{int(used)} / {int(max)} {unit}</b></div><progress {max} value={Math.min(used, max)}></progress></div>
{/snippet}

<section class="panel plan">
  <header><TypeIcon id={planner.product} name={game.typeName(planner.product)} size={26} /><h2 class="grow">{t.planets.panels.plan} <Help about="colonyPlan" /></h2><button class="btn" onclick={() => openItem(planner.product)}>{t.planets.plan.market}</button></header>
  <div class="body stack">
    <div class="fields">
      <label class="field"><span>{t.planets.plan.product}</span>
        <select class="input" value={planner.product} onchange={(e) => planner.choose(Number(e.currentTarget.value))}>
          {#each tiers as { tier, products } (tier)}<optgroup label={t.planets.tier(tier)}>{#each products as p (p)}<option value={p}>{game.typeName(p)}</option>{/each}</optgroup>{/each}
        </select></label>
      <label class="field"><span>{t.planets.plan.mode} <Help about="planetMode" /></span>
        <select class="input" value={planner.extracting ? 'extract' : 'factory'} onchange={(e) => { planner.mode = e.currentTarget.value as 'extract' | 'factory'; planner.counts = {}; }}>
          <option value="extract" disabled={!planner.kinds.length}>{t.planets.plan.extract}</option><option value="factory">{t.planets.plan.factory}</option>
        </select></label>
      <label class="field"><span>{t.planets.plan.level} <b class="bright">{settings.planetsLevel}</b></span><input type="range" min="0" max="5" bind:value={settings.planetsLevel} /></label>
    </div>
    {#if planner.kinds.length}<p class="small dim">{t.planets.plan.alone(planner.kinds.map((k) => t.planets.kinds[k]).join(', '))}</p>
    {:else}<p class="note small">{t.planets.plan.split}</p>{/if}
    {#if trained !== undefined && settings.planetsLevel > trained}<p class="note warn">{t.planets.plan.untrained(trained)}</p>{/if}

    {#if planner.extracting}
      <table class="table"><thead><tr><th>{t.planets.plan.resource}</th><th>{t.planets.plan.yield} <Help about="planetYield" /></th><th>{t.planets.plan.heads}</th><th class="num">{t.planets.plan.unused}</th></tr></thead><tbody>
        {#each planner.resources as r (r)}
          {const wasted = $derived(flow.waste.find(([type]) => type === r)?.[1] ?? 0)}
          <tr><td>{game.typeName(r)}</td>
            <td><input class="input short" type="number" min="0" step="500" aria-label="{t.planets.plan.yield}, {game.typeName(r)}" value={planner.yieldOf(r).perHour} oninput={(e) => set(r, { perHour: number(e) })} /></td>
            <td><input class="input short" type="number" min="1" max={MAX_HEADS} aria-label="{t.planets.plan.heads}, {game.typeName(r)}" value={planner.yieldOf(r).heads} oninput={(e) => set(r, { heads: Math.min(MAX_HEADS, number(e)) })} /></td>
            <td class={['num', { warn: wasted > 0 }]}>{wasted ? t.planets.perHour(int(wasted)) : '–'}</td></tr>
        {/each}
      </tbody></table>
    {/if}

    <table class="table"><thead><tr><th>{t.planets.plan.factories}</th><th>{t.planets.plan.count}</th><th class="num">{t.planets.plan.output}</th><th class="num">{t.planets.plan.busy}</th><th>{t.planets.plan.limit}</th></tr></thead><tbody>
      {#each plan.factories as f (f.product)}
        {const row = $derived(flow.factories.find((x) => x.product === f.product))}
        <tr><td>{game.typeName(f.product)}</td>
          <td><input class="input short" type="number" min="0" max="99" aria-label="{t.planets.plan.count}, {game.typeName(f.product)}" value={f.count} oninput={(e) => (planner.counts[f.product] = Math.floor(number(e)))} /></td>
          <td class="num bright">{row ? t.planets.perHour(dec(row.perHour)) : '–'}</td><td class="num">{row ? `${int(row.busy * 100)}%` : '–'}</td>
          <td class="small">{!row ? '–' : row.short ? t.planets.plan.short(game.typeName(row.short)) : t.planets.plan.enough}</td></tr>
      {/each}
    </tbody></table>
    {#if edited}<button class="btn" onclick={() => (planner.counts = {})}>{t.planets.plan.advise}</button>{/if}

    <div class="fields">
      <label class="field"><span>{t.planets.plan.launchpads}</span><input class="input" type="number" min="0" max="10" bind:value={planner.launchpads} /></label>
      <label class="field"><span>{t.planets.plan.storages}</span><input class="input" type="number" min="0" max="10" bind:value={planner.storages} /></label>
      <label class="field"><span>{t.planets.plan.links} <Help about="planetLinks" /></span><input class="input" type="number" min="0" bind:value={planner.linkKm} /></label>
    </div>
    <div class="fields">{@render meter('CPU', usage.cpu, usage.maxCpu, 'tf')}{@render meter('Power Grid', usage.power, usage.maxPower, 'MW')}</div>
    {#if !usage.fits}<p class="note bad">{t.planets.plan.tooBig}</p>{/if}

    <div class="fields">
      <label class="field"><span>{t.planets.plan.hub}</span><select class="input" bind:value={settings.marketHub}>{#each HUBS as h (h.name)}<option>{h.name}</option>{/each}</select></label>
      <label class="field"><span>{t.planets.plan.customs} <Help about="customs" /></span><input class="input" type="number" min="0" max="100" step="0.5" bind:value={settings.planetsTax} /></label>
      <label class="switch"><input type="checkbox" bind:checked={settings.planetsOrders} /> {t.planets.plan.orders}</label>
    </div>
    {#if planner.priceFailure}<p class="note bad">{t.planets.plan.noPrices(planner.priceFailure)} <button class="link" onclick={() => planner.loadPrices(hub().station)}>{t.planets.plan.retry}</button></p>
    {:else if !planner.prices}<p class="empty">{t.planets.plan.loadingPrices}</p>
    {:else}
      <table class="table money"><tbody>
        <tr><td>{t.planets.plan.income}</td><td class="num">{isk(money.income * 24)}</td></tr>
        {#if money.purchases}<tr><td>{t.planets.plan.purchases}</td><td class="num">−{isk(money.purchases * 24)}</td></tr>{/if}
        <tr><td>{t.planets.plan.customsPaid} <span class="dim small">{t.planets.plan.perUnit(int(customsTax(planner.product, recipes, settings.planetsTax / 100, 'out')))}</span></td><td class="num">−{isk(money.customs * 24)}</td></tr>
        <tr><td>{t.planets.plan.sales} <span class="dim small">{dec(saleFee() * 100)}%</span></td><td class="num">−{isk(money.sales * 24)}</td></tr>
        <tr class="total"><td>{t.planets.plan.net}</td><td class={['num', daily > 0 ? 'good' : 'bad']}>{isk(daily)} ISK</td></tr>
      </tbody></table>
      {#if money.unknown.length}<p class="note warn">{t.planets.plan.unknown(money.unknown.map(game.typeName).join(', '))}</p>{/if}
      {#if crowded && traded}<p class="note warn">{t.planets.plan.crowded(int(made * 24), int(traded.amount))}</p>{/if}
      <p class="small dim">{t.planets.plan.setup(isk(usage.cost), daily > 0 ? dec(usage.cost / daily) : '')} {t.planets.plan.haul(int(haul))}</p>
    {/if}
  </div>
</section>
