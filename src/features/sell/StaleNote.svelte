<script lang="ts">
  import { t } from '../../lib/i18n/index.ts';
  import { onMount } from 'svelte';
  import { changesSince, type SaleChange, type SaleQuery } from '../../lib/domain/selling.ts';
  import { game } from '../../lib/state/game.svelte.ts';
  import { ago } from '../../lib/ui/format.ts';
  import type { Markets } from './find-buyers.ts';

  const { markets, query, onrefresh }: { markets: Markets; query: SaleQuery; onrefresh: () => void } = $props();
  /** Dopo questo tempo i prezzi possono essere cambiati abbastanza da contare. */
  const OLD = 15 * 60_000;

  let now = $state(Date.now());
  onMount(() => {
    const timer = setInterval(() => (now = Date.now()), 30_000);
    return () => clearInterval(timer);
  });

  const nameOf = (index: number) => game.graph.systems[index].name;
  const reasons: Record<SaleChange, () => string> = {
    cargo: () => t.sell.stale.cargo,
    origin: () => t.sell.stale.origin(nameOf(markets.origin), nameOf(query.origin)),
    lowsec: () => (markets.lowsec ? t.sell.stale.lowsecIncluded : t.sell.stale.lowsecExcluded),
    roads: () => t.sell.stale.roads,
  };
  const changes = $derived(changesSince(markets, query).map((c) => reasons[c]()));
  const old = $derived(now - markets.at >= OLD);
</script>

{#if changes.length || old}
  <div class="note warn row stale">
    <p class="grow"><b class="bright">{t.sell.stale.title}</b>: {[...changes, ...(old ? [t.sell.stale.oldPrices(ago(markets.at, now))] : [])].join('; ')}.</p>
    <button class="btn" onclick={onrefresh} disabled={!query.cargo.length}>{t.sell.stale.refresh}</button>
  </div>
{/if}
