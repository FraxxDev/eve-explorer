<script lang="ts">
  /** Una riga dell'elenco e, se è un contenitore aperto, ciò che ha dentro. */
  import type { Item } from '../../lib/domain/assets.ts';
  import { t } from '../../lib/i18n/index.ts';
  import { game } from '../../lib/state/game.svelte.ts';
  import { int, isk, price } from '../../lib/ui/format.ts';
  import TypeIcon from '../../lib/ui/TypeIcon.svelte';
  import ItemLink from '../market/ItemLink.svelte';
  import Self from './ItemRows.svelte';
  import type { Stock } from './stock.svelte.ts';

  const { stock, item, depth = 0, place }: { stock: Stock; item: Item; depth?: number; /** Luogo, quando si guardano tutti insieme. */ place?: string } = $props();
  let open = $state(false);
  const name = $derived(stock.nameOf(item.type));
  const given = $derived(stock.givenName(item));
  const worth = $derived(stock.worth([item]));
  const volume = $derived(game.typeVolume(item.type) * item.quantity);
</script>

<tr>
  <td class="name" style:--depth={depth}>
    <span class="row">
      {#if item.inside.length}<button class="arrow" aria-expanded={open} aria-label={t.hangar.open(given ?? name)} onclick={() => (open = !open)}>▸</button>{:else}<span class="gap"></span>{/if}
      <TypeIcon id={item.type} {name} size={24} />
      <span><ItemLink type={item.type} {name} />{#if given}<span class="tag">{given}</span>{/if}{#if item.copy}<span class="tag">{t.hangar.copy}</span>{:else if item.fitted}<span class="tag">{t.hangar.fitted}</span>{/if}
        {#if place}<br /><span class="dim small">{place}</span>{/if}</span>
    </span>
  </td>
  <td class="num">{int(item.quantity)}</td>
  <td class="num dim">{volume < 10 ? price(volume) : int(volume)}</td>
  <td class="num bright">{stock.priced ? (worth.value ? isk(worth.value) : '–') : stock.priceFailure ? '–' : '…'}</td>
</tr>
{#if open}{#each item.inside as child (child.id)}<Self {stock} item={child} depth={depth + 1} />{/each}{/if}
