<script lang="ts">
  import Help from '../../lib/ui/Help.svelte';
  import { CORVETTE_HULLS, EXPLORER_HULLS } from '../../lib/config.ts';
  import type { SlotKind } from '../../lib/data/types.ts';
  import { game } from '../../lib/state/game.svelte.ts';
  import TypeIcon from '../../lib/ui/TypeIcon.svelte';
  import { editor } from './editor.svelte.ts';
  import PresetList from './PresetList.svelte';
  import { t } from '../../lib/i18n/index.ts';

  const TABS = t.fit.browser.tabs;
  const KINDS: Record<SlotKind, string> = t.fit.browser.kinds;
  const LIMIT = 120;
  /** Le skill al massimo aumentano CPU e power grid del 25%. */
  const SKILL_BONUS = 1.25;

  let tab = $state<keyof typeof TABS>('hulls');
  let text = $state('');
  let kind = $state<SlotKind>('medium');
  let basicOnly = $state(true);
  let usableOnly = $state(true);

  $effect(() => {
    if (!editor.slot) return;
    kind = editor.slot.kind;
    tab = 'modules';
  });

  const query = $derived(text.trim().toLowerCase());
  const hulls = $derived([...game.hulls.values()].filter((h) => h.name.toLowerCase().includes(query) || h.group.toLowerCase().includes(query)));
  const modules = $derived([...game.modules.values()].filter((m) =>
    m.slot === kind && (!m.rigSize || m.rigSize === editor.hull.rigSize) && (!basicOnly || m.meta === 1)
    && (!usableOnly || (m.cpu <= editor.hull.cpu * SKILL_BONUS && m.power <= editor.hull.power * SKILL_BONUS))
    && (m.name.toLowerCase().includes(query) || m.group.toLowerCase().includes(query))));

  const drag = (kind: 'hull' | 'module', id: number) => (event: DragEvent) => event.dataTransfer?.setData('text/plain', `${kind}:${id}`);

  function pick(typeId: number) {
    const target = editor.slot;
    editor.addModule(typeId, target?.kind === kind ? target : undefined);
  }
</script>

<section class="panel browser">
  <header class="tabs" role="tablist">
    {#each Object.entries(TABS) as [key, label] (key)}
      <button class={{ on: tab === key }} role="tab" aria-selected={tab === key} onclick={() => (tab = key as keyof typeof TABS)}>{label}</button>
    {/each}
  </header>
  {#if tab === 'presets'}
    <PresetList />
  {:else}
    <div class="filters">
      <input class="input" type="search" placeholder={tab === 'hulls' ? t.fit.browser.searchHull : t.fit.browser.searchModule} aria-label={t.fit.browser.search} bind:value={text} />
      {#if tab === 'modules'}
        <div class="row">
          {#each Object.entries(KINDS) as [key, label] (key)}<button class={['btn grow', { on: kind === key }]} onclick={() => { kind = key as SlotKind; editor.slot = undefined; }}>{label}</button>{/each}
        </div>
        <label class="switch"><input type="checkbox" bind:checked={basicOnly} /> {t.fit.browser.basicOnly}</label>
        <label class="switch"><input type="checkbox" bind:checked={usableOnly} /> {t.fit.browser.usableOnly}</label>
      {/if}
    </div>
    <div class="body flush list">
      {#if tab === 'hulls'}
        {#if !query}
          <h3>{t.fit.browser.recommended} <Help about="slots" /></h3>
          {#each EXPLORER_HULLS as id (id)}{@render hull(id)}{/each}
          <h3>{t.fit.browser.corvettes}</h3>
          {#each CORVETTE_HULLS as id (id)}{@render hull(id)}{/each}
          <h3>{t.fit.browser.allShips}</h3>
        {/if}
        {#each hulls.slice(0, LIMIT) as h (h.id)}{@render hull(h.id)}{:else}<p class="empty">{t.fit.browser.noShip}</p>{/each}
        {#if hulls.length > LIMIT}<p class="empty">{t.fit.browser.moreShips(hulls.length - LIMIT)}</p>{/if}
      {:else}
        {#each modules.slice(0, LIMIT) as m (m.id)}
          <button class="item" draggable="true" ondragstart={drag('module', m.id)} onclick={() => pick(m.id)} title="{m.group} · CPU {m.cpu} · PG {m.power}">
            <TypeIcon id={m.id} name={m.name} size={28} /><span class="grow">{m.name}<br /><span class="dim small">{m.group}</span></span>
          </button>
        {:else}<p class="empty">{t.fit.browser.noModule}</p>{/each}
        {#if modules.length > LIMIT}<p class="empty">{t.fit.browser.moreModules(modules.length - LIMIT)}</p>{/if}
      {/if}
    </div>
  {/if}
</section>

{#snippet hull(id: number)}
  {const h = $derived(game.hulls.get(id))}
  {#if h}
    <button class={['item', { on: editor.hull.id === id }]} draggable="true" ondragstart={drag('hull', id)} onclick={() => editor.newFit(id)}>
      <TypeIcon {id} name={h.name} size={32} /><span class="grow">{h.name}<br /><span class="dim small">{h.group}</span></span>
      <span class="dim small" title={t.fit.browser.slotCounts}>{h.slots.high}·{h.slots.medium}·{h.slots.low}·{h.slots.rig}</span>
    </button>
  {/if}
{/snippet}
