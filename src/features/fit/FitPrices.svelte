<script lang="ts">
  import Help from '../../lib/ui/Help.svelte';
  import { quoteList, shoppingList, type HubQuote } from '../../lib/fitting/pricing.ts';
  import { game } from '../../lib/state/game.svelte.ts';
  import { notify } from '../../lib/state/notices.svelte.ts';
  import { isk } from '../../lib/ui/format.ts';
  import Icon from '../../lib/ui/Icon.svelte';
  import { openItem } from '../market/market.svelte.ts';
  import { editor } from './editor.svelte.ts';
  import { t } from '../../lib/i18n/index.ts';

  let answer = $state.raw<{ list: Map<number, number>; quotes: HubQuote[] } | undefined>();
  let chosen = $state('');
  let failure = $state('');

  const list = $derived(shoppingList(editor.fit));
  const quotes = $derived(answer?.quotes ?? []);
  /** I prezzi arrivati sono proprio quelli del fit aperto. */
  const fresh = $derived(answer?.list === list);
  const quote = $derived(quotes.find((q) => q.hub.name === chosen) ?? quotes[0]);

  $effect(() => {
    const wanted = list;
    failure = '';
    // Attende che finiscano le modifiche prima di interrogare il mercato.
    const timer = setTimeout(async () => {
      try {
        const quotes = await quoteList(wanted);
        if (wanted === list) answer = { list: wanted, quotes };
      } catch (error) {
        if (wanted === list) failure = error instanceof Error ? error.message : String(error);
      }
    }, 350);
    return () => clearTimeout(timer);
  });

  async function copy() {
    // Formato accettato da "Multibuy" nel mercato del gioco.
    await navigator.clipboard.writeText([...list].map(([id, n]) => `${game.typeName(id)} x${n}`).join('\n'));
    notify(t.fit.prices.copied, 'good');
  }
</script>

<section class="panel prices">
  <header>
    <h2 class="grow">{t.fit.prices.title} <Help about="cost" /> {#if !fresh && !failure}<span class="dim small">{t.fit.prices.updating}</span>{/if}</h2>
    <button class="btn quiet" onclick={copy}><Icon name="copy" size={15} />Multibuy</button>
  </header>
  {#if failure}<p class="note bad">{t.fit.prices.unavailable(failure)}</p>{/if}
  <div class="hubs">
    {#each quotes as q (q.hub.name)}
      <button class={['btn', { on: quote === q }]} onclick={() => (chosen = q.hub.name)} title={q.missing.length ? t.fit.prices.missing(q.missing.length) : t.fit.prices.allAvailable}>
        <span>{q.hub.name}{fresh && q.missing.length ? '*' : ''}</span><b>{fresh ? isk(q.total) : '…'}</b>
      </button>
    {/each}
  </div>
  {#if quote}
    <div class="body flush">
      <table class="table"><tbody>
        {#each list as [id, quantity] (id)}
          <tr><td><button class="link" title={t.fit.prices.openInMarket} onclick={() => openItem(id)}>{game.typeName(id)}</button>{#if quantity > 1}<span class="dim"> ×{quantity}</span>{/if}</td><td class="num">{#if !fresh}…{:else if quote.lines.has(id)}{isk(quote.lines.get(id)!)}{:else}<span class="warn">{t.fit.prices.notForSale}</span>{/if}</td></tr>
        {/each}
      </tbody></table>
    </div>
  {/if}
</section>
