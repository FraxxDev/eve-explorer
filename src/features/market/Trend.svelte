<script lang="ts">
  import { percent, price } from '../../lib/ui/format.ts';
  import Help from '../../lib/ui/Help.svelte';
  import type { ItemData } from './item.svelte.ts';
  import { market } from './market.svelte.ts';
  import PriceChart from './PriceChart.svelte';

  const { data }: { data: ItemData } = $props();
  const now = $derived(data.book?.sell[0]?.price);
</script>

<section class="panel trend">
  <header><h2 class="grow">Andamento · {market.hub.name} <Help about="history" /></h2>
    {#if data.month && now}<span class="small dim">oggi {percent(now / data.month - 1)} rispetto alla media di 30 giorni ({price(data.month)})</span>{/if}</header>
  <div class="body">
    {#if data.days && data.days.length > 1}<PriceChart history={data.days} />{:else}<p class="empty">{data.days ? 'Qui non è stato scambiato abbastanza per disegnare un andamento.' : data.failure ? 'Storico non disponibile.' : 'Leggo lo storico…'}</p>{/if}
  </div>
</section>
