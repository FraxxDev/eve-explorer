<script lang="ts">
  import { t } from '../../lib/i18n/index.ts';
  import Rich from '../../lib/ui/Rich.svelte';
  import Help from '../../lib/ui/Help.svelte';
  import { game } from '../../lib/state/game.svelte.ts';
  import { intel } from '../../lib/state/intel.svelte.ts';
  import { notifyError } from '../../lib/state/notices.svelte.ts';
  import { pilot } from '../../lib/state/pilot.svelte.ts';
  import { route } from '../../lib/state/route.svelte.ts';
  import { settings } from '../../lib/state/settings.svelte.ts';
  import { forgetVisit, recentVisits } from '../../lib/state/visits.ts';
  import { COOLDOWNS } from '../../lib/domain/visits.ts';
  import { ago } from '../../lib/ui/format.ts';
  import Icon from '../../lib/ui/Icon.svelte';
  import Score from '../../lib/ui/Score.svelte';
  import { play } from '../../lib/ui/sound.ts';
  import SystemSearch from '../../lib/ui/SystemSearch.svelte';
  import RoadChoice from './RoadChoice.svelte';
  import { view } from './view.svelte.ts';

  const start = $derived(game.graph.get(settings.startSystem));
  const avoided = $derived(settings.avoid.flatMap((id) => game.graph.get(id) ?? []));

  const visited = $derived(recentVisits().flatMap((v) => { const s = game.graph.get(v.id); return s ? [{ s, time: v.time }] : []; }));

  /** Tappe di ogni giro proposto che stanno in una tempesta elettrica. */
  const stormStops = $derived(route.tours.map((tour) => tour.stops.filter((i) => intel.electric.has(i)).length));

  /** Con i limiti scelti le strade tranquille portano in poche regioni: non è l'app che si ripete. */
  const regions = $derived(new Set(route.tours.map((tour) => tour.region)).size);

  async function plan() {
    await route.plan();
    if (route.tours.length) play('done');
    if (route.path.length) view.focus(route.path);
  }

  function choose(i: number) {
    route.select(i);
    view.focus(route.path);
  }

  $effect(() => {
    if (settings.useWormholes) intel.refreshWormholes().catch((e) => notifyError(e, 'EVE-Scout'));
  });
</script>

<section class="panel planner">
  <header><h2>{t.explore.planner.title}</h2></header>
  <div class="body stack">
    <div class="field">
      <span>{t.explore.planner.start} <Help about="start" /></span>
      <div class="row">
        <SystemSearch value={start} placeholder={t.explore.planner.startSystem} onpick={(s) => (settings.startSystem = s.id)} />
        {#if pilot.systemId}
          <button class="btn icon" title={t.explore.planner.useMyPosition} aria-label={t.explore.planner.useMyPosition} onclick={() => (settings.startSystem = pilot.systemId!)}><Icon name="explore" /></button>
        {/if}
      </div>
    </div>
    <RoadChoice />
    <label class="field"><span><Rich text={t.explore.planner.maxJumps(settings.maxJumps)} /> <Help about="maxJumps" /></span><input type="range" min="5" max="50" bind:value={settings.maxJumps} /></label>
    <label class="field"><span><Rich text={t.explore.planner.stops(settings.stops)} /> <Help about="stops" /></span><input type="range" min="3" max="12" bind:value={settings.stops} /></label>
    <label class="field"><span><Rich text={t.explore.planner.minScore(settings.minScore)} /> <Help about="minScore" /></span><input type="range" min="40" max="95" step="5" bind:value={settings.minScore} /></label>
    <div class="row"><label class="switch"><input type="checkbox" bind:checked={settings.varyTours} /> {t.explore.planner.vary}</label><Help about="varyTours" /></div>
    <div class="row"><label class="switch"><input type="checkbox" bind:checked={settings.useWormholes} /> {t.explore.planner.wormholes}</label><Help about="wormholes" /></div>
    <div class="row"><label class="switch"><input type="checkbox" bind:checked={settings.returnTrip} /> {t.explore.planner.returnTrip}</label><Help about="returnTrip" /></div>
    <div class="field">
      <span>{t.explore.planner.visited} <Help about="visits" /></span>
      <div class="row">
        <select class="input grow" aria-label={t.explore.planner.visitModeAria} bind:value={settings.visitMode}>
          <option value="auto">{t.explore.planner.visitAuto}</option>
          <option value="manual">{t.explore.planner.visitManual}</option>
          <option value="off">{t.explore.planner.visitOff}</option>
        </select>
        {#if settings.visitMode !== 'off'}
          <select class="input span" aria-label={t.explore.planner.visitSpanAria} bind:value={settings.visitHours}>
            {#each COOLDOWNS as hours (hours)}<option value={hours}>{t.explore.planner.forSpan(hours)}</option>{/each}
          </select>
        {/if}
      </div>
    </div>
    {#if settings.visitMode !== 'off'}
      {#if visited.length}
        <details class="visited">
          <summary class="small">{t.explore.planner.excluded(visited.length)}</summary>
          <div class="row wrap">
            {#each visited as { s, time } (s.id)}
              <button class="tag" title={t.explore.planner.visitedChip(ago(time))} onclick={() => forgetVisit(s.id)}>{s.name} ×</button>
            {/each}
          </div>
        </details>
      {/if}
    {/if}
    <label class="field">
      <span>{t.explore.planner.electric} <Help about="electricStorms" /></span>
      <select class="input" aria-label={t.explore.planner.electricAria} bind:value={settings.electricStorms}>
        <option value="avoid">{t.explore.planner.electricAvoid}</option>
        <option value="ignore">{t.explore.planner.electricIgnore}</option>
        <option value="seek">{t.explore.planner.electricSeek}</option>
      </select>
    </label>
    {#if settings.electricStorms !== 'ignore' && !intel.stormsKnown}<p class="dim small">{t.explore.planner.stormsMissing}</p>{/if}
    {#if avoided.length}
      <div class="row wrap">
        <span class="dim small">{t.explore.planner.avoid}</span>
        {#each avoided as s (s.id)}
          <button class="tag bad" title={t.explore.planner.unavoid} onclick={() => (settings.avoid = settings.avoid.filter((id) => id !== s.id))}>{s.name} ×</button>
        {/each}
      </div>
    {/if}
    <button class="btn primary" onclick={plan} disabled={route.planning || !start}>{route.planning ? t.explore.planner.computing : !settings.varyTours ? t.explore.planner.find : route.tours.length ? t.explore.planner.findOthers : t.explore.planner.findVaried}</button>
    {#if route.status}<p class="dim small" role="status">{route.status}</p>{/if}
  </div>
  {#if route.tours.length}
    <h3 class="tours-title">{t.explore.planner.tours} <Help about="tours" /></h3>
    {#if settings.electricStorms === 'seek' && intel.stormsKnown && !route.tours.some((tour) => tour.stops.some((i) => intel.electric.get(i) === 'core'))}<p class="tours-note dim small">{t.explore.planner.noStormStops}</p>{/if}
    {#if settings.varyTours && !route.planning && regions < 3}<p class="tours-note dim small">{t.explore.planner.fewRegions(regions)}</p>{/if}
    <div class="list tours">
      {#each route.tours as tour, i (i)}
        <button class={['item tour', { on: route.selected === i }]} onclick={() => choose(i)}>
          <Score score={tour.averageScore} />
          <span class="grow">
            <b class="bright">{game.graph.systems[tour.entry].name}</b> <span class="dim">{tour.region}</span><br />
            <span class="small dim">{t.explore.planner.tourSummary(tour.travelJumps, tour.stops.length)}{#if tour.returnJumps}{' '}{t.explore.planner.tourReturn(tour.returnJumps)}{/if} · {t.explore.planner.tourFresh(tour.fresh)} · {tour.pirate}{#if stormStops[i]}{' '}<span class="storm-name electric">{t.explore.planner.tourStorm(stormStops[i])}</span>{/if}</span>
          </span>
          {#if tour.worst < 50}<span class="bad" title={t.explore.planner.worst(Math.round(tour.worst))}><Icon name="warn" /></span>{/if}
        </button>
      {/each}
    </div>
  {/if}
</section>
