<script lang="ts">
  import { t } from '../../lib/i18n/index.ts';
  import Rich from '../../lib/ui/Rich.svelte';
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
  const wait = (days: number) => (days < 1 ? t.sell.buyers.lessThanDay : days < 1.5 ? t.sell.buyers.aboutOneDay : t.sell.buyers.aboutDays(Math.round(days)));
  const names = (buyer: Buyer) => buyer.stops.map((s) => s.name).join(' → ');
  const kept = (line: SoldLine) => line.quantity - line.plan.sold;
  const sum = (steps: SaleStep[], field: 'amount' | 'net') => steps.reduce((total, s) => total + s[field], 0);

  /** Quanta parte del carico si vende, detta una volta sola. */
  function share(buyer: Buyer): { text: string; whole: boolean } {
    if (buyer.lines.every((l) => !kept(l))) return { text: t.sell.buyers.sellsAll, whole: true };
    if (buyer.lines.length === 1) return { text: t.sell.buyers.sellsPieces(int(buyer.lines[0].plan.sold), int(buyer.lines[0].quantity)), whole: false };
    return { text: t.sell.buyers.sellsItems(buyer.lines.filter((l) => l.plan.sold).length, buyer.lines.length), whole: false };
  }

  /** Vendite di una tappa, dalla più redditizia. */
  function rows(buyer: Buyer, stop: Stop): Row[] {
    const all = buyer.lines.flatMap((line): Row[] => {
      const here = line.plan.steps.filter((s) => s.market === stop.key);
      const now = here.filter((s) => s.how === 'now');
      const orders = here.filter((s) => s.how === 'order').map((s) => ({ line, how: t.sell.buyers.yourOrder(wait(s.days)), amount: s.amount, at: price(s.price), net: s.net }));
      if (!now.length) return orders;
      if (buyer.lines.length === 1 && now.length <= FULL_STEPS) return [...now.map((s) => ({ line, how: t.sell.buyers.sellNow, amount: s.amount, at: price(s.price), net: s.net })), ...orders];
      const at = now.length > 1 ? t.sell.buyers.range(price(now[0].price), price(now.at(-1)!.price)) : price(now[0].price);
      return [{ line, how: t.sell.buyers.sellNow, amount: sum(now, 'amount'), at, net: sum(now, 'net') }, ...orders];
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
        <span class="grow"><b class="bright">{names(buyer)}</b> {#if i === 0}<span class="tag good">{t.sell.buyers.recommended}</span>{/if}{#if i > 0 && buyer.net === best && best > buyers[0].net}<span class="tag">{t.sell.buyers.topEarnings}</span>{/if}<br />
          <span class="dim small">{buyer.stops.length > 1 ? t.sell.buyers.splitCargo : buyer.stops[0].isHub ? t.sell.buyers.tradeHub : t.sell.buyers.localMarket} · {t.sell.buyers.jumps(buyer.jumps)}{buyer.days ? ` · ${t.sell.buyers.waiting(wait(buyer.days), isk(buyer.instant))}` : ''}</span></span>
        <span class="num"><b class="bright amount">{isk(buyer.net)}</b><br /><span class={['small', part.whole ? 'dim' : 'warn']}>{part.text}</span></span>
        <span title={t.sell.buyers.worstPoint}><Score score={buyer.worst} /></span>
      </button>
      {#if open === buyer.key || i === 0}
        <div class="sale-detail">
          {#each buyer.stops as stop (stop.key)}
            {const sales = $derived(rows(buyer, stop))}
            {const id = $derived(`${buyer.key}/${stop.key}`)}
            {const shown = $derived(full.has(id) ? sales : sales.slice(0, ROWS))}
            <p>{#if stop.station}{t.sell.buyers.dockAt} <b class="bright">{stop.station}</b>{:else}<b class="bright">{stop.name}</b>{/if}</p>
            <div class="wide"><table class="table"><thead><tr>{#if buyer.lines.length > 1}<th>{t.sell.buyers.item}</th>{/if}<th>{t.sell.buyers.how}</th><th class="num">{t.sell.buyers.pieces}</th><th class="num">{t.sell.buyers.price}</th><th class="num">{t.sell.buyers.net}</th></tr></thead><tbody>
              {#each shown as row, n (n)}
                <tr>{#if buyer.lines.length > 1}<td><button class="link" title={t.sell.buyers.openInMarket} onclick={() => openItem(row.line.typeId)}>{row.line.name}</button></td>{/if}<td>{row.how}</td><td class="num">{int(row.amount)}</td><td class="num">{row.at}</td><td class="num bright">{isk(row.net)}</td></tr>
              {/each}
            </tbody></table></div>
            {#if shown.length < sales.length}<button class="btn quiet" onclick={() => showAll(id)}>{t.sell.buyers.showAll(sales.length)}</button>{/if}
          {/each}
          {@render leftovers(buyer)}
          {#if buyer.net >= PRECIOUS && buyer.jumps}<p class="dim small">{t.sell.buyers.precious(isk(buyer.net))} <Help about="precious" /></p>{/if}
          {#if buyer.jumps}<button class="btn" onclick={() => ontravel(buyer)}><Icon name="flag" />{t.sell.buyers.routeTo(names(buyer))}</button>{:else}<p class="good">{t.sell.buyers.alreadyThere}</p>{/if}
        </div>
      {/if}
    </article>
  {:else}<p class="empty">{empty}</p>{/each}
</div>

{#snippet leftovers(buyer: Buyer)}
  {const some = $derived(buyer.lines.filter((l) => l.plan.sold && kept(l)))}
  {const none = $derived(buyer.lines.filter((l) => !l.plan.sold))}
  {#if buyer.lines.length === 1 && some.length}
    <p class="note warn"><Rich text={t.sell.buyers.leftPieces(int(kept(some[0])))} /></p>
  {:else if some.length || none.length}
    <details class="note warn left-out">
      <summary>{t.sell.buyers.leftItems(some.length + none.length)}</summary>
      {#if none.length}<p class="dim small">{t.sell.buyers.noOneBuys}</p><ul>{#each none as line (line.typeId)}<li>{line.name}</li>{/each}</ul>{/if}
      {#if some.length}<p class="dim small">{t.sell.buyers.onlyPart}</p><ul>{#each some as line (line.typeId)}<li>{line.name}, {t.sell.buyers.remaining(int(kept(line)))}</li>{/each}</ul>{/if}
    </details>
  {/if}
{/snippet}
