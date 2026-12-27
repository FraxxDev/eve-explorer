<script lang="ts">
  import './market.css';
  import Catalogue from './Catalogue.svelte';
  import ItemDetail from './ItemDetail.svelte';
  import { market } from './market.svelte.ts';
  import WatchList from './WatchList.svelte';

  /** Gli ordini di CCP cambiano ogni 5 minuti; il margine lascia scadere la copia locale. */
  const REFRESH = 5 * 60_000 + 5000;
  let tick = $state(0);

  $effect(() => {
    const timer = setInterval(() => tick++, REFRESH);
    return () => clearInterval(timer);
  });
</script>

<div class="page market-page">
  <Catalogue />
  {#if market.item !== undefined}<ItemDetail item={market.item} {tick} />
  {:else}<section class="panel hint"><p class="empty">Scegli un oggetto dal catalogo per vedere i prezzi negli hub, l'andamento nel tempo e gli ordini aperti.</p></section>{/if}
  <WatchList {tick} />
</div>
