<script lang="ts">
  import './production.css';
  import { loadProduction } from '../../lib/data/static.ts';
  import { t } from '../../lib/i18n/index.ts';
  import { settings } from '../../lib/state/settings.svelte.ts';
  import IndustryPage from './industry/IndustryPage.svelte';
  import MiningPage from './mining/MiningPage.svelte';
  import PlanetsPage from './planets/PlanetsPage.svelte';

  const TABS = ['planets', 'industry', 'mining'] as const;
</script>

<div class="production">
  <div class="row tabs" role="group" aria-label={t.production.tabsLabel}>
    {#each TABS as tab (tab)}<button class={['btn', { on: settings.productionTab === tab }]} aria-pressed={settings.productionTab === tab} onclick={() => (settings.productionTab = tab)}>{t.production.tabs[tab]}</button>{/each}
  </div>
  {#await loadProduction()}
    <p class="empty">{t.production.loading}</p>
  {:then data}
    {#if settings.productionTab === 'planets'}<PlanetsPage {data} />
    {:else if settings.productionTab === 'industry'}<IndustryPage {data} />
    {:else}<MiningPage {data} />{/if}
  {:catch error}
    <p class="note bad">{t.production.failed(error.message)}</p>
  {/await}
</div>
