<script lang="ts">
  import { HUBS } from '../../lib/config.ts';
  import { game } from '../../lib/state/game.svelte.ts';
  import { settings } from '../../lib/state/settings.svelte.ts';
  import { percent, price } from '../../lib/ui/format.ts';
  import Help from '../../lib/ui/Help.svelte';
  import TypeIcon from '../../lib/ui/TypeIcon.svelte';
  import ItemSearch from './ItemSearch.svelte';
  import { loadQuotes, market, type Quote } from './market.svelte.ts';

  const { tick }: { tick: number } = $props();
  /** Idee per iniziare: moneta di gioco, nave e bottino da exploration. */
  const IDEAS = ['PLEX', 'Heron', 'Intact Armor Plates', 'Logic Circuit', 'Power Circuit'];
  let quotes = $state.raw<Map<number, Quote>>(new Map());
  let failure = $state('');

  const ideas = IDEAS.flatMap((name) => game.typeId(name) ?? []);

  $effect(() => {
    void [tick, settings.marketHub];
    let current = true;
    loadQuotes([...settings.watch]).then(
      (result) => { if (current) [quotes, failure] = [result, '']; },
      (e) => { if (current) failure = e instanceof Error ? e.message : String(e); },
    );
    return () => (current = false);
  });
</script>

<section class="panel watch">
  <header>
    <h2 class="grow">Osservati <Help about="watch" /></h2>
    <select class="input" aria-label="Hub di riferimento" bind:value={settings.marketHub}>{#each HUBS as hub (hub.name)}<option>{hub.name}</option>{/each}</select>
  </header>
  <div class="finder"><ItemSearch onpick={(type) => (market.item = type)} /></div>
  {#if failure}<p class="note bad">Prezzi non aggiornati: {failure}</p>{/if}
  <div class="body flush list">
    {#each settings.watch as type (type)}
      {const quote = $derived(quotes.get(type))}
      <button class={['item', { on: market.item === type }]} onclick={() => (market.item = type)}>
        <TypeIcon id={type} name={game.typeName(type)} size={28} />
        <span class="grow ellipsis">{game.typeName(type)}</span>
        <span class="num">
          <b class="bright">{quote ? (quote.sell === undefined ? '–' : price(quote.sell)) : '…'}</b><br />
          {#if quote?.change !== undefined}<span class={['small', quote.change > 0.005 ? 'good' : quote.change < -0.005 ? 'bad' : 'dim']}>{percent(quote.change)}</span>{:else}<span class="small dim">–</span>{/if}
        </span>
      </button>
    {:else}
      <div class="ideas">
        <p class="dim">Cerca un oggetto e premi la stella per tenerlo d'occhio qui. Per esempio:</p>
        <div class="row wrap">{#each ideas as type (type)}<button class="btn" onclick={() => (market.item = type)}>{game.typeName(type)}</button>{/each}</div>
      </div>
    {/each}
  </div>
</section>
