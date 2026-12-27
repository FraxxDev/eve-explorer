<script lang="ts">
  import { t } from '../../lib/i18n/index.ts';
  import { percent, price } from '../../lib/ui/format.ts';
  import Help from '../../lib/ui/Help.svelte';
  import type { ItemData } from './item.svelte.ts';
  import { market } from './market.svelte.ts';
  import PriceChart from './PriceChart.svelte';

  const { data }: { data: ItemData } = $props();
  const now = $derived(data.book?.sell[0]?.price);
</script>

<section class="panel trend">
  <header><h2 class="grow">{t.market.panels.trend} · {market.hub.name} <Help about="history" /></h2>
    {#if data.month && now}<span class="small dim">{t.market.trend.versusMonth(percent(now / data.month - 1), price(data.month))}</span>{/if}</header>
  <div class="body">
    {#if data.days && data.days.length > 1}<PriceChart history={data.days} />{:else}<p class="empty">{data.days ? t.market.trend.tooLittle : data.failure ? t.market.trend.unavailable : t.market.trend.reading}</p>{/if}
  </div>
</section>
