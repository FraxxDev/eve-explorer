<script lang="ts">
  import Help from '../../lib/ui/Help.svelte';
  import { int, isk } from '../../lib/ui/format.ts';
  import Icon from '../../lib/ui/Icon.svelte';
  import Score from '../../lib/ui/Score.svelte';
  import Sec from '../../lib/ui/Sec.svelte';
  import { openItem } from '../market/market.svelte.ts';
  import type { Buyer } from './find-buyers.ts';

  const { buyers, searched, ontravel }: { buyers: Buyer[]; searched: boolean; ontravel: (buyer: Buyer) => void } = $props();
  let open = $state('');
  const best = $derived(Math.max(...buyers.map((b) => b.net)));
</script>

<section class="panel">
  <header><h2 class="grow">Dove vendere <Help about="selling" /></h2><span class="dim small">Netto, tasse già tolte</span></header>
  <div class="body flush list">
    {#each buyers as buyer, i (buyer.key)}
      {const kept = $derived(buyer.lines.filter((l) => l.lowball || l.sold < l.quantity))}
      <article class={['buyer', { first: i === 0 }]}>
        <button class="item" aria-expanded={open === buyer.key} onclick={() => (open = open === buyer.key ? '' : buyer.key)}>
          <Sec value={buyer.system.security} />
          <span class="grow"><b class="bright">{buyer.name}</b> {#if i === 0}<span class="tag good">Consigliato</span>{/if}{#if buyer.net === best && i > 0}<span class="tag">Guadagno più alto</span>{/if}<br /><span class="dim small">{buyer.isHub ? 'Hub commerciale' : 'Mercato locale'} · {buyer.system.region} · {buyer.jumps} salti</span></span>
          <span class="num"><b class="bright amount">{isk(buyer.net)}</b><br /><span class={['small', { warn: kept.length > 0, dim: !kept.length }]}>{kept.length ? `${kept.length} da tenere` : 'vende tutto'}</span></span>
          <span title="Punto più rischioso del viaggio"><Score score={buyer.worst} /></span>
        </button>
        {#if open === buyer.key || i === 0}
          <div class="detail">
            {#if buyer.station}<p>Attracca a <b class="bright">{buyer.station}</b></p>{/if}
            <table class="table"><thead><tr><th>Oggetto</th><th class="num">Quantità</th><th class="num">Ricavo lordo</th></tr></thead><tbody>
              {#each buyer.lines as line (line.typeId)}
                <tr><td><button class="link" title="Apri nel Mercato" onclick={() => openItem(line.typeId)}>{line.name}</button></td><td class="num">{int(line.sold)}/{int(line.quantity)}</td>
                  <td class="num">{#if line.lowball}<span class="warn">offerta troppo bassa, tienilo</span>{:else if !line.sold}<span class="dim">nessun compratore</span>{:else}{isk(line.total)}{/if}</td></tr>
              {/each}
            </tbody></table>
            {#if buyer.jumps}<button class="btn" onclick={() => ontravel(buyer)}><Icon name="flag" />Rotta per {buyer.name}</button>{:else}<p class="good">Sei già nel sistema giusto.</p>{/if}
          </div>
        {/if}
      </article>
    {:else}
      <p class="empty">{searched ? 'Nessun compratore a un prezzo onesto per questi oggetti.' : 'Incolla il bottino per confrontare hub e mercati vicini.'}</p>
    {/each}
  </div>
</section>
