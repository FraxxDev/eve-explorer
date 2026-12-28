<script lang="ts">
  import { t } from '../../lib/i18n/index.ts';
  import { game } from '../../lib/state/game.svelte.ts';
  import { pilot } from '../../lib/state/pilot.svelte.ts';
  import { route } from '../../lib/state/route.svelte.ts';
  import { rulesOf } from '../../lib/state/roads.ts';
  import { settings } from '../../lib/state/settings.svelte.ts';
  import Help from '../../lib/ui/Help.svelte';
  import Icon from '../../lib/ui/Icon.svelte';
  import RoadChoice from '../../lib/ui/RoadChoice.svelte';
  import SystemSearch from '../../lib/ui/SystemSearch.svelte';
  import { view } from './view.svelte.ts';

  const home = $derived(game.graph.get(settings.homeSystem));
  /** Con il login la posizione vera, altrimenti quella segnata sulla rotta o il sistema scelto sulla mappa. */
  const from = $derived((pilot.systemId ? game.graph.get(pilot.systemId)?.index : undefined) ?? view.selected ?? route.path[route.progress]);

  async function goHome() {
    if (from === undefined) return;
    await route.goHome(from);
    if (route.path.length) view.focus(route.path);
  }
</script>

<section class="panel home">
  <header><h2>{t.explore.home.title} <Help about="home" /></h2></header>
  <div class="body stack">
    <div class="row">
      <SystemSearch value={home} placeholder={t.explore.home.homeSystem} onpick={(s) => (settings.homeSystem = s.id)} />
      <button class="btn" onclick={goHome} disabled={from === undefined}><Icon name="flag" />{from === undefined ? t.explore.home.chooseWhere : t.explore.home.from(game.graph.systems[from].name)}</button>
    </div>
    {#if route.waiting}<p class="dim small" role="status">{t.explore.home.waiting}</p>{/if}
    <details class="more">
      <summary class="small">{t.explore.roads.summary(rulesOf('cargo'))}</summary>
      <RoadChoice load="cargo" />
    </details>
    {#if pilot.session}<label class="switch"><input type="checkbox" bind:checked={settings.autoHome} /> {t.explore.home.keepReady}</label>
    {:else}<p class="dim small">{t.explore.home.withoutBefore} <a href="#/profile">{t.explore.home.login}</a> {t.explore.home.withoutAfter}</p>{/if}
  </div>
</section>
