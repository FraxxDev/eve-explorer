<script lang="ts">
  /** Il viaggio di chiunque: da dove, verso dove e per quale strada. Vale per ogni rotta dell'app, giri compresi. */
  import NewMark from '../../app/NewMark.svelte';
  import type { StarSystem } from '../../lib/domain/graph.ts';
  import { t } from '../../lib/i18n/index.ts';
  import { game } from '../../lib/state/game.svelte.ts';
  import { intel } from '../../lib/state/intel.svelte.ts';
  import { notifyError } from '../../lib/state/notices.svelte.ts';
  import { pilot } from '../../lib/state/pilot.svelte.ts';
  import { route } from '../../lib/state/route.svelte.ts';
  import { settings } from '../../lib/state/settings.svelte.ts';
  import Help from '../../lib/ui/Help.svelte';
  import Icon from '../../lib/ui/Icon.svelte';
  import SystemSearch from '../../lib/ui/SystemSearch.svelte';
  import RoadChoice from './RoadChoice.svelte';
  import { view } from './view.svelte.ts';

  const start = $derived(game.graph.get(settings.startSystem));
  const avoided = $derived(settings.avoid.flatMap((id) => game.graph.get(id) ?? []));
  /** Meta della rotta attiva, se è un viaggio semplice e non un giro, un ritorno o più fermate. */
  const goal = $derived(route.selected < 0 && route.home === undefined && route.stops.length === 1 ? game.graph.systems[route.stops[0]] : undefined);

  function travel(to: StarSystem) {
    route.goTo(to.index);
    if (route.path.length) view.focus(route.path);
  }

  function startFrom(id: number) {
    settings.startSystem = id;
    // Un viaggio appena chiesto e non ancora iniziato segue la nuova partenza.
    if (goal && !route.progress && goal.id !== id) travel(goal);
  }

  $effect(() => {
    if (settings.useWormholes) intel.refreshWormholes().catch((e) => notifyError(e, 'EVE-Scout'));
  });
</script>

<section class="panel trip">
  <header><h2>{t.explore.trip.title} <Help about="trip" /> <NewMark id="trip" /></h2></header>
  <div class="body stack">
    <div class="field">
      <span>{t.explore.trip.start} <Help about="start" /></span>
      <div class="row">
        <SystemSearch value={start} placeholder={t.explore.trip.startSystem} onpick={(s) => startFrom(s.id)} />
        {#if pilot.systemId}
          <button class="btn icon" title={t.explore.trip.useMyPosition} aria-label={t.explore.trip.useMyPosition} onclick={() => startFrom(pilot.systemId!)}><Icon name="explore" /></button>
        {/if}
      </div>
    </div>
    <div class="field"><span>{t.explore.trip.goal}</span><SystemSearch value={goal} placeholder={t.explore.trip.goalSystem} onpick={travel} /></div>
    <div class="road-choice">
      <RoadChoice />
      <p class="dim small">{t.explore.roads.everywhere}</p>
    </div>
    <details class="more">
      <summary class="small">{t.explore.trip.more}{#if avoided.length}{' '}· {t.explore.trip.avoiding(avoided.length)}{/if}</summary>
      <div class="stack">
        <div class="row"><label class="switch"><input type="checkbox" bind:checked={settings.useWormholes} /> {t.explore.trip.wormholes}</label><Help about="wormholes" /></div>
        <label class="field">
          <span>{t.explore.trip.electric} <Help about="electricStorms" /></span>
          <select class="input" aria-label={t.explore.trip.electricAria} bind:value={settings.electricStorms}>
            <option value="avoid">{t.explore.trip.electricAvoid}</option>
            <option value="ignore">{t.explore.trip.electricIgnore}</option>
            <option value="seek">{t.explore.trip.electricSeek}</option>
          </select>
        </label>
        {#if settings.electricStorms !== 'ignore' && !intel.stormsKnown}<p class="dim small">{t.explore.trip.stormsMissing}</p>{/if}
        {#if avoided.length}
          <div class="row wrap">
            <span class="dim small">{t.explore.trip.avoid}</span>
            {#each avoided as s (s.id)}
              <button class="tag bad" title={t.explore.trip.unavoid} onclick={() => (settings.avoid = settings.avoid.filter((id) => id !== s.id))}>{s.name} ×</button>
            {/each}
          </div>
        {/if}
      </div>
    </details>
    {#if route.status && !route.touring}<p class="dim small" role="status">{route.status}</p>{/if}
  </div>
</section>
