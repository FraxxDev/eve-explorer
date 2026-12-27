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
  /** Prezzi mostrati uno per uno; con molti oggetti basta il primo e l'ultimo. */
  const FULL_STEPS = 6;
  /** Oltre questo valore un carico merita prudenza anche in highsec. */
  const PRECIOUS = 100_000_000;

  let open = $state('');
  const best = $derived(Math.max(...buyers.map((b) => b.net)));
  const wait = (days: number) => (days < 1 ? 'meno di un giorno' : days < 1.5 ? 'circa 1 giorno' : `circa ${Math.round(days)} giorni`);
  const names = (buyer: Buyer) => buyer.stops.map((s) => s.name).join(' → ');
  const kept = (line: SoldLine) => line.quantity - line.plan.sold;
  const of = (line: SoldLine, stop: Stop, how: SaleStep['how']) => line.plan.steps.filter((s) => s.market === stop.key && s.how === how);
  const sum = (steps: SaleStep[], field: 'amount' | 'net') => steps.reduce((total, s) => total + s[field], 0);
</script>

<div class="list">
  {#each buyers as buyer, i (buyer.key)}
    {const unsold = $derived(buyer.lines.filter((l) => kept(l) > 0).length)}
    <article class={['buyer', { first: i === 0 }]}>
      <button class="item" aria-expanded={open === buyer.key || i === 0} onclick={() => (open = open === buyer.key ? '' : buyer.key)}>
        <Sec value={Math.min(...buyer.stops.map((s) => s.system.security))} />
        <span class="grow"><b class="bright">{names(buyer)}</b> {#if i === 0}<span class="tag good">Consigliato</span>{/if}{#if i > 0 && buyer.net === best && best > buyers[0].net}<span class="tag">Guadagno più alto</span>{/if}<br />
          <span class="dim small">{buyer.stops.length > 1 ? 'Carico diviso' : buyer.stops[0].isHub ? 'Hub commerciale' : 'Mercato locale'} · {buyer.jumps} salti{buyer.days ? ` · attesa ${wait(buyer.days)}` : ''}</span></span>
        <span class="num"><b class="bright amount">{isk(buyer.net)}</b><br />
          <span class="small">{#if buyer.days}<span class="dim">subito {isk(buyer.instant)}</span>{:else if unsold}<span class="warn">{unsold} da tenere</span>{:else}<span class="dim">vende tutto</span>{/if}</span></span>
        <span title="Punto più rischioso del viaggio, highsec escluso"><Score score={buyer.worst} /></span>
      </button>
      {#if open === buyer.key || i === 0}
        <div class="detail">
          {#each buyer.stops as stop (stop.key)}
            <p>{#if stop.station}Attracca a <b class="bright">{stop.station}</b>{:else}<b class="bright">{stop.name}</b>{/if}</p>
            <div class="wide"><table class="table"><thead><tr><th>Oggetto</th><th>Come</th><th class="num">Pezzi</th><th class="num">Prezzo</th><th class="num">Netto</th></tr></thead><tbody>
              {#each buyer.lines as line (line.typeId)}
                {const now = $derived(of(line, stop, 'now'))}
                {#if now.length && now.length <= FULL_STEPS && buyer.lines.length === 1}
                  {#each now as step (step.price)}{@render sale(line, 'Vendi subito', step.amount, price(step.price), step.net)}{/each}
                {:else if now.length}
                  {@render sale(line, 'Vendi subito', sum(now, 'amount'), now.length > 1 ? `da ${price(now[0].price)} a ${price(now.at(-1)!.price)}` : price(now[0].price), sum(now, 'net'))}
                {/if}
                {#each of(line, stop, 'order') as step (step.price)}{@render sale(line, `Tuo ordine, ${wait(step.days)}`, step.amount, price(step.price), step.net)}{/each}
              {/each}
            </tbody></table></div>
          {/each}
          {#each buyer.lines.filter((l) => kept(l) > 0) as line (line.typeId)}
            <p class="warn small">Tieni {int(kept(line))} {line.name}: {line.lowball && !line.plan.sold ? 'c\'è solo chi offre meno di metà del prezzo normale' : 'qui non c\'è abbastanza richiesta a un prezzo onesto'}.</p>
          {/each}
          {#if buyer.net >= PRECIOUS && buyer.jumps}<p class="dim small">Porti merce per {isk(buyer.net)} ISK: un carico così può attirare attacchi anche in highsec. Valuta più viaggi. <Help about="precious" /></p>{/if}
          {#if buyer.jumps}<button class="btn" onclick={() => ontravel(buyer)}><Icon name="flag" />Rotta per {names(buyer)}</button>{:else}<p class="good">Sei già nel sistema giusto.</p>{/if}
        </div>
      {/if}
    </article>
  {:else}<p class="empty">{empty}</p>{/each}
</div>

{#snippet sale(line: SoldLine, how: string, amount: number, at: string, net: number)}
  <tr><td><button class="link" title="Apri nel Mercato" onclick={() => openItem(line.typeId)}>{line.name}</button></td><td>{how}</td><td class="num">{int(amount)}</td><td class="num">{at}</td><td class="num bright">{isk(net)}</td></tr>
{/snippet}
