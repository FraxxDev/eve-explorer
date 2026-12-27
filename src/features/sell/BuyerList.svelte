<script lang="ts">
  import type { SaleStep } from '../../lib/domain/selling.ts';
  import { int, isk, price } from '../../lib/ui/format.ts';
  import Help from '../../lib/ui/Help.svelte';
  import Icon from '../../lib/ui/Icon.svelte';
  import Score from '../../lib/ui/Score.svelte';
  import Sec from '../../lib/ui/Sec.svelte';
  import { openItem } from '../market/market.svelte.ts';
  import type { Buyer, SoldLine, Stop } from './find-buyers.ts';

  const { buyers, empty, ontravel }: { buyers: Buyer[]; empty: string; ontravel: (buyer: Buyer) => void } = $props();
  /** Prezzi mostrati uno per uno; oltre, basta il primo e l'ultimo. */
  const FULL_STEPS = 6;
  /** Righe mostrate per ogni tappa prima di "Mostra tutti". */
  const ROWS = 12;
  /** Oltre questo valore un carico merita prudenza anche in highsec. */
  const PRECIOUS = 100_000_000;

  interface Row {
    line: SoldLine;
    how: string;
    amount: number;
    at: string;
    net: number;
  }

  let open = $state('');
  /** Tappe di cui si vedono tutte le righe. */
  let full = $state.raw<ReadonlySet<string>>(new Set());
  const best = $derived(Math.max(...buyers.map((b) => b.net)));
  const wait = (days: number) => (days < 1 ? 'meno di un giorno' : days < 1.5 ? 'circa 1 giorno' : `circa ${Math.round(days)} giorni`);
  const names = (buyer: Buyer) => buyer.stops.map((s) => s.name).join(' → ');
  const kept = (line: SoldLine) => line.quantity - line.plan.sold;
  const sum = (steps: SaleStep[], field: 'amount' | 'net') => steps.reduce((total, s) => total + s[field], 0);

  /** Quanta parte del carico si vende, detta una volta sola. */
  function share(buyer: Buyer): { text: string; whole: boolean } {
    if (buyer.lines.every((l) => !kept(l))) return { text: 'vende tutto', whole: true };
    if (buyer.lines.length === 1) return { text: `vende ${int(buyer.lines[0].plan.sold)} pezzi su ${int(buyer.lines[0].quantity)}`, whole: false };
    return { text: `vende ${buyer.lines.filter((l) => l.plan.sold).length} oggetti su ${buyer.lines.length}`, whole: false };
  }

  /** Vendite di una tappa, dalla più redditizia. */
  function rows(buyer: Buyer, stop: Stop): Row[] {
    const all = buyer.lines.flatMap((line): Row[] => {
      const here = line.plan.steps.filter((s) => s.market === stop.key);
      const now = here.filter((s) => s.how === 'now');
      const orders = here.filter((s) => s.how === 'order').map((s) => ({ line, how: `Tuo ordine, ${wait(s.days)}`, amount: s.amount, at: price(s.price), net: s.net }));
      if (!now.length) return orders;
      if (buyer.lines.length === 1 && now.length <= FULL_STEPS) return [...now.map((s) => ({ line, how: 'Vendi subito', amount: s.amount, at: price(s.price), net: s.net })), ...orders];
      const at = now.length > 1 ? `da ${price(now[0].price)} a ${price(now.at(-1)!.price)}` : price(now[0].price);
      return [{ line, how: 'Vendi subito', amount: sum(now, 'amount'), at, net: sum(now, 'net') }, ...orders];
    });
    return buyer.lines.length === 1 ? all : all.sort((a, b) => b.net - a.net);
  }

  const showAll = (key: string) => (full = new Set([...full, key]));
</script>

<div class="list">
  {#each buyers as buyer, i (buyer.key)}
    {const part = $derived(share(buyer))}
    <article class={['buyer', { first: i === 0 }]}>
      <button class="item" aria-expanded={open === buyer.key || i === 0} onclick={() => (open = open === buyer.key ? '' : buyer.key)}>
        <Sec value={Math.min(...buyer.stops.map((s) => s.system.security))} />
        <span class="grow"><b class="bright">{names(buyer)}</b> {#if i === 0}<span class="tag good">Consigliato</span>{/if}{#if i > 0 && buyer.net === best && best > buyers[0].net}<span class="tag">Guadagno più alto</span>{/if}<br />
          <span class="dim small">{buyer.stops.length > 1 ? 'Carico diviso' : buyer.stops[0].isHub ? 'Hub commerciale' : 'Mercato locale'} · {buyer.jumps === 1 ? '1 salto' : `${buyer.jumps} salti`}{buyer.days ? ` · attesa ${wait(buyer.days)}, subito ${isk(buyer.instant)}` : ''}</span></span>
        <span class="num"><b class="bright amount">{isk(buyer.net)}</b><br /><span class={['small', part.whole ? 'dim' : 'warn']}>{part.text}</span></span>
        <span title="Punto più rischioso del viaggio, highsec escluso"><Score score={buyer.worst} /></span>
      </button>
      {#if open === buyer.key || i === 0}
        <div class="sale-detail">
          {#each buyer.stops as stop (stop.key)}
            {const sales = $derived(rows(buyer, stop))}
            {const id = $derived(`${buyer.key}/${stop.key}`)}
            {const shown = $derived(full.has(id) ? sales : sales.slice(0, ROWS))}
            <p>{#if stop.station}Attracca a <b class="bright">{stop.station}</b>{:else}<b class="bright">{stop.name}</b>{/if}</p>
            <div class="wide"><table class="table"><thead><tr>{#if buyer.lines.length > 1}<th>Oggetto</th>{/if}<th>Come</th><th class="num">Pezzi</th><th class="num">Prezzo</th><th class="num">Netto</th></tr></thead><tbody>
              {#each shown as row, n (n)}
                <tr>{#if buyer.lines.length > 1}<td><button class="link" title="Apri nel Mercato" onclick={() => openItem(row.line.typeId)}>{row.line.name}</button></td>{/if}<td>{row.how}</td><td class="num">{int(row.amount)}</td><td class="num">{row.at}</td><td class="num bright">{isk(row.net)}</td></tr>
              {/each}
            </tbody></table></div>
            {#if shown.length < sales.length}<button class="btn quiet" onclick={() => showAll(id)}>Mostra tutte le {sales.length} vendite</button>{/if}
          {/each}
          {@render leftovers(buyer)}
          {#if buyer.net >= PRECIOUS && buyer.jumps}<p class="dim small">Porti merce per {isk(buyer.net)} ISK: un carico così può attirare attacchi anche in highsec. Valuta più viaggi. <Help about="precious" /></p>{/if}
          {#if buyer.jumps}<button class="btn" onclick={() => ontravel(buyer)}><Icon name="flag" />Rotta per {names(buyer)}</button>{:else}<p class="good">Sei già nel sistema giusto.</p>{/if}
        </div>
      {/if}
    </article>
  {:else}<p class="empty">{empty}</p>{/each}
</div>

{#snippet leftovers(buyer: Buyer)}
  {const some = $derived(buyer.lines.filter((l) => l.plan.sold && kept(l)))}
  {const none = $derived(buyer.lines.filter((l) => !l.plan.sold))}
  {#if buyer.lines.length === 1 && some.length}
    <p class="note warn">Ti restano <b class="bright">{int(kept(some[0]))}</b> pezzi: qui nessun altro li compra a un prezzo onesto. Dividi il carico, oppure aspetta con un tuo ordine.</p>
  {:else if some.length || none.length}
    <details class="note warn left-out">
      <summary>Ti {some.length + none.length === 1 ? 'resta 1 oggetto' : `restano ${some.length + none.length} oggetti`}, del tutto o in parte</summary>
      {#if none.length}<p class="dim small">Nessuno li compra qui a un prezzo onesto:</p><ul>{#each none as line (line.typeId)}<li>{line.name}</li>{/each}</ul>{/if}
      {#if some.length}<p class="dim small">I compratori ne vogliono solo una parte:</p><ul>{#each some as line (line.typeId)}<li>{line.name}, ne restano {int(kept(line))}</li>{/each}</ul>{/if}
    </details>
  {/if}
{/snippet}
