<script lang="ts">
  import { t } from '../../lib/i18n/index.ts';
  import Help from '../../lib/ui/Help.svelte';
  import { allianceName } from '../../lib/api/esi.ts';
  import { RELIC_VALUE } from '../../lib/data/pirates.ts';
  import type { StarSystem } from '../../lib/domain/graph.ts';
  import { stormAge } from '../../lib/domain/storms.ts';
  import { game } from '../../lib/state/game.svelte.ts';
  import { intel } from '../../lib/state/intel.svelte.ts';
  import { notifyError } from '../../lib/state/notices.svelte.ts';
  import { route } from '../../lib/state/route.svelte.ts';
  import { settings } from '../../lib/state/settings.svelte.ts';
  import { forgetVisit, markVisited, visitedAt } from '../../lib/state/visits.ts';
  import { ago, dec, isk } from '../../lib/ui/format.ts';
  import Icon from '../../lib/ui/Icon.svelte';
  import Rich from '../../lib/ui/Rich.svelte';
  import Score from '../../lib/ui/Score.svelte';
  import Sec from '../../lib/ui/Sec.svelte';
  import FightNote from './FightNote.svelte';
  import PilotsInput from './PilotsInput.svelte';
  import PlaceEditor from './PlaceEditor.svelte';
  import { view } from './view.svelte.ts';
  import WormholeInfo from '../sites/WormholeInfo.svelte';
  import { wormholes } from '../sites/wormholes.svelte.ts';

  const { system }: { system: StarSystem } = $props();
  const start = $derived(game.graph.get(settings.startSystem));
  const risk = $derived(intel.riskOf(system));
  const activity = $derived((void intel.version, intel.activityOf(system.id)));
  const kills = $derived((void intel.version, intel.killsIn(system.id).filter((k) => !k.npc)));
  const owner = $derived((void intel.version, intel.ownerOf(system.id)));
  const storms = $derived((void intel.version, intel.storms.get(system.index) ?? []));
  const visited = $derived(visitedAt(system.id));
  const avoided = $derived(settings.avoid.includes(system.id));
  /** Gli id dei sistemi wormhole partono da qui: sulla mappa c'è solo Thera. */
  const inWormholeSpace = $derived(system.id >= 31_000_000);
  const wormhole = $derived(inWormholeSpace ? wormholes.data?.get(system.id) : undefined);

  $effect(() => {
    if (inWormholeSpace) wormholes.need();
  });

  $effect(() => {
    if (system.regionId < 11_000_000 && !intel.hasRegion(system.regionId)) intel.loadRegion(system.regionId).catch((e) => notifyError(e, 'zKillboard'));
  });

  function toggleAvoid() {
    settings.avoid = avoided ? settings.avoid.filter((id) => id !== system.id) : [...settings.avoid, system.id];
    if (!avoided && route.remaining.includes(system.index)) route.recheck();
  }
</script>

<section class="panel system">
  <header>
    <Sec value={system.security} /><h2 class="grow">{system.name}</h2>
    <button class="btn icon quiet" aria-label={t.explore.close} onclick={() => (view.selected = undefined)}><Icon name="close" /></button>
  </header>
  <div class="body stack">
    <div class="row">
      <Score score={risk.score} large />
      <div>
        <p>{system.region} <span class="dim">› {system.constellation}</span></p>
        <p class="dim small">
          {#if system.pirate}{system.pirate}{#if system.band === 'null' && RELIC_VALUE[system.pirate]}{t.explore.system.relic(dec(RELIC_VALUE[system.pirate]))} <Help about="relic" />{/if}{/if}
          {#if system.stations}{t.explore.system.stations(system.stations)}{/if}
        </p>
        {#if owner}{#await allianceName(owner) then name}<p class="small">{t.explore.system.owner(name)} <Help about="owner" /></p>{:catch}{''}{/await}{/if}
      </div>
    </div>
    {#if wormhole}<WormholeInfo system={wormhole} />{/if}
    {#if risk.campSuspected}<p class="note bad">{t.explore.system.camp} <Help about="camp" /></p>{/if}
    {#if risk.fight}<FightNote fight={risk.fight} />{/if}

    {#each storms as storm (storm.kind)}
      {const core = $derived(storm.strength === 'core')}
      <div class={['note', { warn: storm.kind === 'electric' }]}>
        <h3 class={['storm-name', storm.kind]}>{t.explore.storm.names[storm.kind]} <Help about="storms" /></h3>
        <p class="small">{t.explore.storm.where(core, storm.distance)}</p>
        <ul class="effects">{#each t.explore.storm.effects[storm.kind](core) as effect (effect)}<li>{effect}</li>{/each}</ul>
        <p class="dim small"><Rich text={t.explore.storm.center(game.graph.systems[storm.center].name, ago(storm.since))} /> {t.explore.storm.age[stormAge(storm.since, Date.now())]}</p>
      </div>
    {/each}

    <div class="system-actions">
      <button class="btn" title={start && t.explore.system.routeFrom(start.name)} onclick={() => { route.goTo(system.index); view.focus(route.path); }}><Icon name="flag" />{t.explore.system.routeHere}</button>
      <button class="btn" onclick={() => route.extend(system.index)} disabled={!route.path.length}><Icon name="plus" />{t.explore.system.addStop}</button>
      <button class="btn" onclick={() => (settings.startSystem = system.id)}><Icon name="explore" />{t.explore.system.startHere}</button>
      <button class={['btn danger', { on: avoided }]} title={t.explore.system.avoidTitle} onclick={toggleAvoid}><Icon name="ban" />{avoided ? t.explore.system.unavoid : t.explore.system.avoid}</button>
      <button class="btn wide" onclick={() => (view.inside = system.index)}><Icon name="orbit" />{t.explore.system.look}</button>
      {#if system.band === 'null' && settings.visitMode !== 'off'}
        <button class={['btn wide', { on: visited }]} title={visited ? t.explore.system.unvisitTitle : t.explore.system.visitTitle} onclick={() => (visited ? forgetVisit(system.id) : markVisited(system.id))}><Icon name="check" />{visited ? t.explore.system.visited(ago(visited)) : t.explore.system.markVisited}</button>
      {/if}
    </div>

    <PlaceEditor {system} />

    <div>
    <h3>{t.explore.system.lastHour} <Help about="activity" /></h3>
    <dl class="stats">
      <div><dt>{t.explore.system.jumps}</dt><dd>{activity.jumps}</dd></div>
      <div><dt>{t.explore.system.shipsLost}</dt><dd>{activity.shipKills}</dd></div>
      <div><dt>{t.explore.system.pods}</dt><dd>{activity.podKills}</dd></div>
      <div><dt>{t.explore.system.npcKills}</dt><dd>{activity.npcKills}</dd></div>
    </dl>
    </div>
    <PilotsInput {system} />

    <div>
      <h3>{t.explore.system.why} <Help about="score" /></h3>
      <ul class="reasons">
        {#each risk.reasons as reason (reason.text)}<li><span class="grow">{reason.text}</span>{#if reason.points}<span class="bad">{reason.points}</span>{/if}</li>
        {:else}<li class="good">{t.explore.system.noDanger}</li>{/each}
      </ul>
    </div>

    <div>
      <h3>{t.explore.system.dayKills} <Help about="kills" /></h3>
      <ul class="reasons">
        {#each kills.slice(0, 8) as kill (kill.id)}
          <li><a class="grow ellipsis" href="https://zkillboard.com/kill/{kill.id}/" target="_blank" rel="noreferrer">{game.typeName(kill.victimShip)}</a><span class="dim small">{isk(kill.value)}</span><span class="small">{ago(kill.time)}</span></li>
        {:else}<li class="dim">{intel.version >= 0 && intel.hasRegion(system.regionId) ? t.explore.system.none : t.explore.system.loadingKills}</li>{/each}
      </ul>
    </div>
  </div>
</section>
