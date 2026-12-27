<script lang="ts">
  import { t } from '../../lib/i18n/index.ts';
  import { untrack } from 'svelte';
  import { averagePrices } from '../../lib/api/esi.ts';
  import { buildCatalogue, byName, groupsAbove, nameMatcher, visibleRows, type CatalogueItem } from '../../lib/domain/catalogue.ts';
  import { game } from '../../lib/state/game.svelte.ts';
  import { int, price } from '../../lib/ui/format.ts';
  import Help from '../../lib/ui/Help.svelte';
  import Icon from '../../lib/ui/Icon.svelte';
  import TypeIcon from '../../lib/ui/TypeIcon.svelte';
  import { filters, NO_FILTERS, ORDERS, PRICES, TIERS } from './filters.svelte.ts';
  import { isWatched, market } from './market.svelte.ts';

  /** Con pochi risultati le categorie si aprono da sole. */
  const AUTO_OPEN = 250;

  let averages = $state.raw<Record<number, number>>({});
  let failed = $state(false);
  /** Categorie aperte sfogliando; durante una ricerca contano invece quelle richiuse a mano. */
  let open = $state.raw(new Set<number>());
  let closed = $state.raw(new Set<number>());

  $effect(() => {
    averagePrices().then((p) => (averages = p), () => (failed = true));
  });

  const filtering = $derived(filters.text.trim() !== '' || filters.tier !== '' || filters.price !== '');
  const tree = $derived.by(() => {
    const matches = nameMatcher(filters.text);
    const tier = TIERS.find((tier) => tier.name === filters.tier);
    const range = PRICES.find((p) => p.name === filters.price);
    const worth = averages;
    const accept = (item: CatalogueItem) => matches(item.name)
      && (!tier || (item.meta !== undefined && tier.metas.includes(item.meta)))
      && (!range || (!!worth[item.id] && worth[item.id] >= range.from && worth[item.id] < range.to));
    const direction = filters.order === 'dearest' ? -1 : 1;
    const order = filters.order === 'name' ? byName
      : (a: CatalogueItem, b: CatalogueItem) => direction * ((worth[a.id] ?? 0) - (worth[b.id] ?? 0)) || byName(a, b);
    return buildCatalogue(game.groups, game.items, accept, order);
  });
  const total = $derived(tree.reduce((sum, b) => sum + b.total, 0));
  const autoOpen = $derived(filtering && total <= AUTO_OPEN);
  const rows = $derived(visibleRows(tree, (id) => (autoOpen ? !closed.has(id) : open.has(id))));

  // Un oggetto aperto da un'altra scheda si ritrova al suo posto nell'elenco.
  $effect(() => {
    const item = market.item === undefined ? undefined : game.item(market.item);
    if (item) open = new Set([...untrack(() => open), ...groupsAbove(game.groups, item.group)]);
  });

  const flipped = (set: Set<number>, id: number) => new Set(set.has(id) ? [...set].filter((x) => x !== id) : [...set, id]);

  function toggle(id: number) {
    if (autoOpen) closed = flipped(closed, id);
    else open = flipped(open, id);
  }
</script>

<section class="panel catalogue">
  <header>
    <h2 class="grow">{t.market.panels.catalogue} <Help about="catalogue" /></h2>
    <span class="dim small">{int(total)} {t.market.catalogue.count(total)}</span>
    <button class="btn icon quiet" title={t.market.catalogue.collapseAll} aria-label={t.market.catalogue.collapseAll} onclick={() => { open = new Set(); closed = new Set(game.groups.map(([id]) => id)); }}><Icon name="refresh" size={15} /></button>
  </header>
  <div class="filters">
    <input class="input" type="search" placeholder={t.market.catalogue.searchPlaceholder} aria-label={t.market.catalogue.searchLabel} spellcheck="false" bind:value={filters.text} oninput={() => (closed = new Set())} />
    <div class="pair">
      <select class="input" aria-label={t.market.catalogue.tier} bind:value={filters.tier}><option value="">{t.market.catalogue.allTiers}</option>{#each TIERS as tier (tier.name)}<option value={tier.name}>{tier.label}</option>{/each}</select>
      <select class="input" aria-label={t.market.catalogue.averagePrice} bind:value={filters.price} disabled={failed}><option value="">{t.market.catalogue.anyPrice}</option>{#each PRICES as p (p.name)}<option value={p.name}>{p.label}</option>{/each}</select>
    </div>
    <div class="row">
      <select class="input grow" aria-label={t.market.catalogue.sortLabel} bind:value={filters.order} disabled={failed}>{#each ORDERS as o (o.id)}<option value={o.id}>{o.label}</option>{/each}</select>
      {#if filtering}<button class="btn" onclick={() => { Object.assign(filters, NO_FILTERS); closed = new Set(); }}><Icon name="close" size={15} />{t.market.catalogue.clear}</button>{/if}
    </div>
    {#if failed}<p class="dim small">{t.market.catalogue.noAverages}</p>{/if}
  </div>
  <div class="body flush list">
    {#each rows as row (row.key)}
      {#if row.kind === 'group'}
        <button class="item branch" style:--depth={row.depth} aria-expanded={row.open} onclick={() => toggle(row.branch.id)}>
          <span class="arrow">▸</span><span class="grow ellipsis">{row.branch.name}</span><span class="dim small">{int(row.branch.total)}</span>
        </button>
      {:else}
        <button class={['item', { on: market.item === row.item.id }]} style:--depth={row.depth} title={row.item.name} onclick={() => (market.item = row.item.id)}>
          <TypeIcon id={row.item.id} name={row.item.name} size={22} />
          <span class="grow ellipsis">{row.item.name}</span>
          {#if isWatched(row.item.id)}<span class="watched" title={t.market.watched}>★</span>{/if}
          <span class="dim small num">{averages[row.item.id] ? price(averages[row.item.id]) : '–'}</span>
        </button>
      {/if}
    {:else}<p class="empty">{t.market.catalogue.empty}</p>{/each}
  </div>
</section>
