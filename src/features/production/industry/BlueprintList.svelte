<script lang="ts">
  import { getBlueprints } from '../../../lib/api/character.ts';
  import type { ProductionData } from '../../../lib/data/types.ts';
  import { nameMatcher } from '../../../lib/domain/catalogue.ts';
  import { stackBlueprints } from '../../../lib/domain/industry.ts';
  import { t } from '../../../lib/i18n/index.ts';
  import { int } from '../../../lib/ui/format.ts';
  import Help from '../../../lib/ui/Help.svelte';
  import TypeIcon from '../../../lib/ui/TypeIcon.svelte';
  import NeedsAccess from '../../../lib/ui/NeedsAccess.svelte';
  import { choice } from './calculator.svelte.ts';
  import { nameOf, recipeOf } from './names.ts';
  import { Personal } from '../../../lib/state/personal.svelte.ts';

  const { data }: { data: ProductionData } = $props();
  const owned = new Personal('esi-characters.read_blueprints.v1', getBlueprints);
  let text = $state('');
  const all = $derived(owned.rows && stackBlueprints(owned.rows).map((stack) => ({ ...stack, name: nameOf(data, stack.type), recipe: recipeOf(data, stack.type) }))
    .sort((a, b) => a.name.localeCompare(b.name, 'en') || Number(a.copy) - Number(b.copy) || b.me - a.me));
  const shown = $derived.by(() => {
    const matches = nameMatcher(text);
    return all?.filter((b) => matches(b.name)) ?? [];
  });
</script>

<section class="panel blueprints">
  <header><h2 class="grow">{t.industry.panels.blueprints} <Help about="industryBlueprints" /></h2>{#if all?.length}<span class="dim small">{int(all.reduce((sum, b) => sum + b.count, 0))}</span>{/if}</header>
  {#if owned.who === undefined}<div class="body"><NeedsAccess /></div>
  {:else}
    {#if all?.length}<div class="filter"><input class="input" type="search" placeholder={t.industry.blueprints.search} aria-label={t.industry.blueprints.search} spellcheck="false" bind:value={text} /></div>{/if}
    <div class="body flush list">
      {#if owned.failure}<div class="note bad">{t.industry.unavailable(owned.failure)} <button class="link" onclick={owned.retry}>{t.industry.retry}</button></div>
      {:else}
        {#each shown as b (b.key)}
          <button class={['item', { on: choice.recipe?.id === b.type }]} disabled={!b.recipe} title={b.recipe ? b.name : t.industry.blueprints.unusable} onclick={() => choice.pick(b.recipe!, b.me, b.te, Math.max(1, b.runs ?? 1))}>
            <TypeIcon id={b.recipe?.output[0] ?? b.type} name={b.name} size={28} />
            <span class="grow about"><span class="ellipsis">{b.name}{#if b.count > 1}<span class="dim">&nbsp;×{int(b.count)}</span>{/if}</span>
              <span class="dim small">{b.copy ? t.industry.blueprints.copy(t.industry.runs(b.runs!, int(b.runs!))) : t.industry.blueprints.original}</span></span>
            {#if b.recipe?.activity !== 11}<span class="dim small num">ME {b.me}<br />TE {b.te}</span>{/if}
          </button>
        {:else}<p class="empty">{!all ? t.industry.reading : all.length ? t.industry.blueprints.noMatch : t.industry.blueprints.none}</p>{/each}
      {/if}
    </div>
  {/if}
</section>
