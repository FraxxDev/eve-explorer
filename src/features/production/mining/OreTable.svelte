<script lang="ts">
  import { nameMatcher } from '../../../lib/domain/catalogue.ts';
  import { FORMS, sortOres, type OreColumn } from '../../../lib/domain/mining.ts';
  import { t } from '../../../lib/i18n/index.ts';
  import { settings } from '../../../lib/state/settings.svelte.ts';
  import { price } from '../../../lib/ui/format.ts';
  import Help from '../../../lib/ui/Help.svelte';
  import TypeIcon from '../../../lib/ui/TypeIcon.svelte';
  import { openItem } from '../../market/market.svelte.ts';
  import type { OreValues } from './values.svelte.ts';

  const { values }: { values: OreValues } = $props();
  const KINDS = ['ore', 'moon', 'ice', 'gas'] as const;
  let text = $state('');
  let column = $state<OreColumn>('top');
  let ascending = $state(false);
  /** Il gas non si raffina. */
  const forms = $derived(FORMS.filter((form) => form !== 'minerals' || settings.miningKind !== 'gas'));
  const sorting = $derived<OreColumn>(column === 'minerals' && settings.miningKind === 'gas' ? 'top' : column);
  const rows = $derived.by(() => {
    const matches = nameMatcher(text);
    return sortOres(values.rows.filter((r) => r.ore.kind === settings.miningKind && matches(r.name)), sorting, ascending);
  });

  function sort(chosen: OreColumn) {
    ascending = sorting === chosen ? !ascending : chosen === 'name';
    column = chosen;
  }
</script>

{#snippet head(id: OreColumn, label: string)}
  <th class={{ num: id !== 'name' }} aria-sort={sorting === id ? (ascending ? 'ascending' : 'descending') : 'none'}><button class={['link', { bright: sorting === id }]} onclick={() => sort(id)}>{label}{#if sorting === id}&nbsp;{ascending ? '▴' : '▾'}{/if}</button></th>
{/snippet}

<section class="panel ores">
  <header><h2 class="grow">{t.mining.panels.ores} <Help about="miningValue" /></h2><span class="dim small">{t.mining.table.unit}</span></header>
  <div class="tools row wrap">
    <div class="row" role="group" aria-label={t.mining.table.kind}>{#each KINDS as kind (kind)}<button class={['btn', { on: settings.miningKind === kind }]} aria-pressed={settings.miningKind === kind} onclick={() => (settings.miningKind = kind)}>{t.mining.kinds[kind]}</button>{/each}</div>
    <input class="input grow" type="search" placeholder={t.mining.table.search} aria-label={t.mining.table.search} spellcheck="false" bind:value={text} />
  </div>
  {#if values.failure}<div class="note bad">{t.mining.unavailable(values.failure)} <button class="link" onclick={values.retry}>{t.mining.retry}</button></div>{/if}
  <div class="body flush">
    <table class="table"><thead><tr>{@render head('name', t.mining.table.name)}{@render head('top', t.mining.table.top)}{#each forms as form (form)}{@render head(form, t.mining.forms[form])}{/each}</tr></thead><tbody>
      {#each rows as { ore, name, value } (ore.id)}
        <tr>
          <td><span class="row"><TypeIcon id={ore.id} {name} size={22} /><button class="link" onclick={() => openItem(ore.id)}>{name}</button></span></td>
          {#if values.ready && value.top === undefined}<td class="num dim" colspan={forms.length + 1}>{t.mining.table.noData}</td>
          {:else}
            <td class="num bright">{value.top === undefined ? '…' : price(value.top)}</td>
            {#each forms as form (form)}<td class={['num', form === value.best ? 'good' : 'dim']}>{value[form] === undefined ? (values.ready ? '–' : '…') : price(value[form])}</td>{/each}
          {/if}
        </tr>
      {:else}<tr><td class="dim" colspan={forms.length + 2}>{t.mining.table.noMatch}</td></tr>{/each}
    </tbody></table>
  </div>
</section>
