<script lang="ts">
  /** Giri di esplorazione in nullsec: un'attività tra le altre, quindi la scheda si può tenere chiusa. */
  import { tick } from 'svelte';
  import { t } from '../../lib/i18n/index.ts';
  import Rich from '../../lib/ui/Rich.svelte';
  import Help from '../../lib/ui/Help.svelte';
  import { game } from '../../lib/state/game.svelte.ts';
  import { intel } from '../../lib/state/intel.svelte.ts';
  import { route } from '../../lib/state/route.svelte.ts';
  import { settings } from '../../lib/state/settings.svelte.ts';
  import { forgetVisit, recentVisits } from '../../lib/state/visits.ts';
  import { COOLDOWNS } from '../../lib/domain/visits.ts';
  import { ago } from '../../lib/ui/format.ts';
  import Icon from '../../lib/ui/Icon.svelte';
  import Score from '../../lib/ui/Score.svelte';
  import { play } from '../../lib/ui/sound.ts';
  import SystemSearch from '../../lib/ui/SystemSearch.svelte';
  import { view } from './view.svelte.ts';

  let scroller = $state<HTMLElement>();
  let found = $state<HTMLElement>();
  const start = $derived(game.graph.get(settings.startSystem));

  const visited = $derived(recentVisits().flatMap((v) => { const s = game.graph.get(v.id); return s ? [{ s, time: v.time }] : []; }));

  /** Tappe di ogni giro proposto che stanno in una tempesta elettrica. */
  const stormStops = $derived(route.tours.map((tour) => tour.stops.filter((i) => intel.electric.has(i)).length));

  /** Con i limiti scelti le strade tranquille portano in poche regioni: non è l'app che si ripete. */
  const regions = $derived(new Set(route.tours.map((tour) => tour.region)).size);

  async function plan() {
    await route.plan();
    if (route.tours.length) play('done');
    // Su schermi bassi i giri trovati resterebbero sotto le opzioni.
    await tick();
    if (found) scroller!.scrollTop = found.offsetTop - scroller!.offsetTop;
    if (route.path.length) view.focus(route.path);
  }

  function choose(i: number) {
    route.select(i);
    view.focus(route.path);
  }
</script>

<section class="panel planner">
  <header><button class="fold" aria-expanded={settings.toursOpen} onclick={() => (settings.toursOpen = !settings.toursOpen)}><Icon name={settings.toursOpen ? 'up' : 'down'} size={16} /><h2>{t.explore.planner.title}</h2></button></header>
  {#if !settings.toursOpen}<p class="about dim small">{t.explore.planner.about}</p>
  {:else}
  <div class="scroll" bind:this={scroller}>
  <div class="body stack">
    {#if start}<p class="small"><Rich text={t.explore.planner.from(start.name)} /></p>{/if}
    <label class="field"><span><Rich text={t.explore.planner.maxJumps(settings.maxJumps)} /> <Help about="maxJumps" /></span><input type="range" min="5" max="50" bind:value={settings.maxJumps} /></label>
    <label class="field"><span><Rich text={t.explore.planner.stops(settings.stops)} /> <Help about="stops" /></span><input type="range" min="3" max="12" bind:value={settings.stops} /></label>
    <p class="small"><Rich text={t.explore.planner.minScore(settings.minScore)} /> <Help about="minScore" /></p>
    <div class="row"><label class="switch"><input type="checkbox" bind:checked={settings.varyTours} /> {t.explore.planner.vary}</label><Help about="varyTours" /></div>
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
    {#if settings.roads === 'high'}
      <div class="note warn small stack"><span>{t.explore.planner.noHigh}</span><button class="btn" onclick={() => route.changeRoads('empty', { style: 'safe' })}>{t.explore.roads.useSafer}</button></div>
    {/if}
    <button class="btn primary" onclick={plan} disabled={route.planning || !start || settings.roads === 'high'}>{route.planning ? t.explore.planner.computing : !settings.varyTours ? t.explore.planner.find : route.tours.length ? t.explore.planner.findOthers : t.explore.planner.findVaried}</button>
    {#if route.status && route.touring}<p class="dim small" role="status">{route.status}</p>{/if}
  </div>
  {#if route.tours.length}
    <h3 class="tours-title" bind:this={found}>{t.explore.planner.tours} <Help about="tours" /></h3>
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
  </div>
  {/if}
</section>
