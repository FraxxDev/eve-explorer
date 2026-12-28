<script lang="ts">
  import NewMark from '../../app/NewMark.svelte';
  import { PLEX } from '../../lib/config.ts';
  import Help from '../../lib/ui/Help.svelte';
  import { quoteList, shoppingList, type HubQuote } from '../../lib/fitting/pricing.ts';
  import { game } from '../../lib/state/game.svelte.ts';
  import { notify } from '../../lib/state/notices.svelte.ts';
  import { settings } from '../../lib/state/settings.svelte.ts';
  import { isk } from '../../lib/ui/format.ts';
  import Icon from '../../lib/ui/Icon.svelte';
  import { cart } from '../market/cart.svelte.ts';
  import ItemLink from '../market/ItemLink.svelte';
  import { editor } from './editor.svelte.ts';
  import { t } from '../../lib/i18n/index.ts';

  let answer = $state.raw<{ list: Map<number, number>; quotes: HubQuote[] } | undefined>();
  let chosen = $state('');
  let failure = $state('');

  const list = $derived(shoppingList(editor.fit, game.loadOf));
  const buyable = $derived([...list].filter(([id]) => game.item(id) && id !== PLEX));
  /** C'è già tutto il fit: un altro clic ne comprerebbe un secondo, quindi il pulsante lo dice. */
  const inCart = $derived(buyable.every(([id, n]) => (settings.cart.find((l) => l.typeId === id)?.quantity ?? 0) >= n));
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

  function addToCart() {
    for (const [id, n] of buyable) cart.add(id, n);
    notify(t.fit.prices.added(editor.fit.name ?? editor.hull.name, buyable.length), 'good');
    const left = [...list.keys()].filter((id) => !buyable.some(([b]) => b === id));
    if (left.length) notify(t.fit.prices.leftOut(left.map(game.typeName).join(', ')), 'warn');
  }
</script>

<section class="panel prices">
  <header>
    <h2 class="grow">{t.fit.prices.title} <Help about="cost" /> {#if !fresh && !failure}<span class="dim small">{t.fit.prices.updating}</span>{/if}</h2>
    <button class="btn quiet" onclick={copy}><Icon name="copy" size={15} />Multibuy</button>
  </header>
  <div class="row to-cart">
    {#if inCart}
      <button class="btn grow" onclick={() => cart.show()}><Icon name="cart" size={15} />{t.fit.prices.openCart}</button>
      <button class="btn" title={t.fit.prices.addAnotherHint} onclick={addToCart}><Icon name="plus" size={15} />{t.fit.prices.addAnother}</button>
    {:else}
      <button class="btn grow" onclick={addToCart}><Icon name="cart" size={15} />{t.fit.prices.toCart}</button>
    {/if}
    <NewMark id="fitCart" />
  </div>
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
          <tr><td><ItemLink type={id} />{#if quantity > 1}<span class="dim"> ×{quantity}</span>{/if}</td><td class="num">{#if !fresh}…{:else if quote.lines.has(id)}{isk(quote.lines.get(id)!)}{:else}<span class="warn">{t.fit.prices.notForSale}</span>{/if}</td></tr>
        {/each}
      </tbody></table>
    </div>
  {/if}
</section>
