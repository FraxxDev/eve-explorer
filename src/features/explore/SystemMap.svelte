<script lang="ts">
  import { t } from '../../lib/i18n/index.ts';
  import Rich from '../../lib/ui/Rich.svelte';
  import { stationNames } from '../../lib/api/esi.ts';
  import { loadInteriors, type Interior } from '../../lib/data/interiors.ts';
  import { arrange, distanceAu, DSCAN_AU, findLookout, type Spot } from '../../lib/domain/orbit.ts';
  import { ambushes, gearAt, type GateGear } from '../../lib/domain/risk.ts';
  import type { StarSystem } from '../../lib/domain/graph.ts';
  import { game } from '../../lib/state/game.svelte.ts';
  import { intel } from '../../lib/state/intel.svelte.ts';
  import { pilot } from '../../lib/state/pilot.svelte.ts';
  import { route } from '../../lib/state/route.svelte.ts';
  import { ago, dec, securityColor } from '../../lib/ui/format.ts';
  import Help from '../../lib/ui/Help.svelte';
  import Icon from '../../lib/ui/Icon.svelte';
  import Sec from '../../lib/ui/Sec.svelte';
  import BubbleCheck from './BubbleCheck.svelte';
  import { view } from './view.svelte.ts';

  const { system }: { system: StarSystem } = $props();

  const PLANETS: Record<number, [name: string, color: string]> = {
    11: [t.explore.interior.planetKinds.temperate, '#6fae7a'], 12: [t.explore.interior.planetKinds.ice, '#b9d6e8'], 13: [t.explore.interior.planetKinds.gas, '#d0a878'], 2014: [t.explore.interior.planetKinds.oceanic, '#4f8fd0'],
    2015: [t.explore.interior.planetKinds.lava, '#d8613c'], 2016: [t.explore.interior.planetKinds.barren, '#a08f78'], 2017: [t.explore.interior.planetKinds.storm, '#8f8fc0'], 2063: [t.explore.interior.planetKinds.plasma, '#c77be0'],
  };
  const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX'];
  const GAP = 24;

  interface Body {
    key: string;
    kind: 'gate' | 'station' | 'planet';
    name: string;
    spot: Spot;
    color: string;
    /** Sistema di arrivo, per i gate. */
    to?: StarSystem;
    /** Kill PvP avvenute qui nelle ultime 24 ore, dalla più recente. */
    kills: number[];
    /** Perdite recenti causate dai pirati NPC: un avviso, non un punteggio. */
    pirates?: number;
    /** Dictor, HIC o smartbomb usati qui da poco, per i gate. */
    gear?: GateGear[];
    role?: 'in' | 'out';
  }

  let interior = $state.raw<{ id: number; data?: Interior } | undefined>();
  let names = $state.raw<Record<number, string>>({});
  let failure = $state('');
  let chosen = $state<string | undefined>();
  let width = $state(420);

  $effect(() => {
    const { id } = system;
    chosen = undefined;
    failure = '';
    loadInteriors().then((all) => {
      if (id !== system.id) return;
      interior = { id, data: all[id] };
      const stations = all[id]?.stations.map(([station]) => station) ?? [];
      // Senza rete la mappa resta valida: le stazioni prendono il numero del pianeta.
      if (stations.length) stationNames(stations).then((found) => (names = found), () => {});
    }, (e) => (failure = e instanceof Error ? e.message : String(e)));
  });

  // Se la mappa mostra il sistema in cui ti trovi, ti segue quando salti.
  const here = $derived(pilot.systemId ? game.graph.get(pilot.systemId)?.index : route.path[route.progress]);
  let last: number | undefined;
  $effect(() => {
    if (here !== last && last !== undefined && view.inside === last && here !== undefined) view.inside = here;
    last = here;
  });

  /** Passaggio della rotta in questo sistema, ancora da fare. */
  const step = $derived(route.path.indexOf(system.index, route.progress));
  const arrivesFrom = $derived(step > 0 ? route.path[step - 1] : undefined);
  const leavesTo = $derived(step >= 0 ? route.path[step + 1] : undefined);

  const bodies = $derived.by((): Body[] => {
    const data = interior?.id === system.id ? interior.data : undefined;
    if (!data) return [];
    void intel.version;
    const all = intel.killsIn(system.id);
    const kills = all.filter((k) => !k.npc);
    const now = Date.now();
    const pirates = ambushes(all, now);
    const at = (id: number) => kills.filter((k) => k.locationId === id).map((k) => k.time);
    return [
      ...data.gates.flatMap(([id, target, ...spot]): Body[] => {
        const to = game.graph.get(target);
        return to ? [{ key: `g${id}`, kind: 'gate', name: to.name, spot, to, color: securityColor(to.security), kills: at(id), pirates: pirates.filter((k) => k.locationId === id).length, gear: gearAt(kills, id, now), role: to.index === leavesTo ? 'out' : to.index === arrivesFrom ? 'in' : undefined }] : [];
      }),
      ...data.stations.map(([id, planet, ...spot]): Body => ({ key: `s${id}`, kind: 'station', name: names[id]?.replace(`${system.name} `, '') ?? t.explore.interior.station(ROMAN[planet] ?? planet), spot, color: 'var(--text)', kills: at(id) })),
      ...data.planets.map(([index, type, x, y, z]): Body => ({ key: `p${index}`, kind: 'planet', name: t.explore.interior.planet(ROMAN[index] ?? index, PLANETS[type]?.[0] ?? t.explore.interior.planetKinds.shattered), spot: [x, y, z], color: PLANETS[type]?.[1] ?? '#777', kills: [] })),
    ];
  });

  // Il grafico resta quadrato e leggibile a ogni larghezza.
  const size = $derived(Math.max(260, Math.min(width, 520)));
  const radius = $derived(size / 2 - 34);
  /** Stazioni nello stesso punto diventano un simbolo solo, con il numero. */
  const marks = $derived.by(() => {
    const groups = new Map<string, Body[]>();
    for (const b of bodies) {
      const key = b.kind === 'station' ? `s${b.spot.map((v) => Math.round(v / 10)).join()}` : b.key;
      groups.set(key, [...(groups.get(key) ?? []), b]);
    }
    const list = [...groups.values()];
    const spots = arrange(list.map((g) => g[0].spot), radius, GAP);
    return list.map((group, i) => ({ group, body: group[0], x: size / 2 + spots[i].x, y: size / 2 + spots[i].y }));
  });
  const reference = $derived(bodies.find((b) => b.key === chosen) ?? bodies.find((b) => b.role === 'in') ?? bodies.find((b) => b.role === 'out') ?? bodies[0]);
  /** Gate da prendere: quello della rotta, altrimenti quello scelto. */
  const exit = $derived(bodies.find((b) => b.role === 'out') ?? (reference?.kind === 'gate' && step < 0 ? reference : undefined));
  const entry = $derived(bodies.find((b) => b.role === 'in'));
  const distance = $derived(entry && exit && distanceAu(entry.spot, exit.spot));
  const lookout = $derived(exit && findLookout(bodies.filter((b) => b.kind === 'planet'), exit.spot));
  /** Strada consigliata sul disegno: gate di arrivo, pianeta da cui controllare, gate di uscita. */
  const way = $derived.by(() => {
    if (!exit || system.band !== 'null') return [];
    const stops = [entry, distance !== undefined && distance <= DSCAN_AU ? undefined : lookout, exit];
    return stops.flatMap((b) => (b && marks.find((m) => m.group.includes(b))) ?? []);
  });
  const away = (b: Body) => (reference ? distanceAu(reference.spot, b.spot) : 0);
  const rows = $derived(bodies.filter((b) => b.kind !== 'planet').sort((a, b) => Number(a.kind === 'station') - Number(b.kind === 'station') || away(a) - away(b)));
  const seen = $derived((void intel.version, intel.hasRegion(system.regionId)));
  const describe = (b: Body) => `${b.kind === 'gate' ? t.explore.interior.gatePrefix : ''}${b.name}, ${dec(away(b))} AU`;
</script>

{#snippet glyph(b: Body)}
  {#if b.kind === 'gate'}<path d="M0 -7L7 0L0 7L-7 0Z" fill="#0b0e10" stroke={b.color} stroke-width="2" />
  {:else if b.kind === 'station'}<rect x="-5" y="-5" width="10" height="10" fill="#0b0e10" stroke={b.color} stroke-width="1.5" />
  {:else}<circle r="5" fill={b.color} />{/if}
{/snippet}

<section class="panel interior" aria-label={t.explore.interior.aria(system.name)}>
  <header>
    <Sec value={system.security} />
    <h2 class="grow">{system.name} <span class="dim">{t.explore.interior.fromInside}</span> <Help about="interior" /></h2>
    <button class="btn icon quiet" title={t.explore.close} aria-label={t.explore.interior.closeAria} onclick={() => (view.inside = undefined)}><Icon name="close" size={16} /></button>
  </header>
  <div class="body">
    {#if failure}<p class="note bad">{failure}</p>
    {:else if !interior}<p class="empty">{t.explore.interior.loading}</p>
    {:else if !bodies.length}<p class="empty">{t.explore.interior.unpublished}</p>
    {:else}
      <div class="orbits" bind:clientWidth={width}>
        <svg width={size} height={size} role="group" aria-label={t.explore.interior.drawing}>
          {#each marks.filter((m) => m.body.kind === 'planet') as m (m.body.key)}<circle class="orbit" cx={size / 2} cy={size / 2} r={Math.hypot(m.x - size / 2, m.y - size / 2)} />{/each}
          {#if way.length > 1}<polyline class="way" points={way.map((m) => `${m.x},${m.y}`).join(' ')} />{/if}
          <circle class="star" cx={size / 2} cy={size / 2} r="8" />
          {#each marks as { group, body, x, y } (body.key)}
            {const hot = $derived(group.some((b) => b.kills.length))}
            <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
            <g class={['body', { chosen: group.includes(reference), near: away(body) <= DSCAN_AU }]} transform="translate({x} {y})" onclick={() => (chosen = body.key)}>
              <title>{group.map(describe).join('\n')}</title>
              <circle class="hit" r="13" />
              {#if hot}<circle class="hot" r="12" />{/if}
              {#if body.role}<circle class="role" r="11" />{/if}
              {@render glyph(body)}
              {#if group.length > 1}<text class="count" x="9" y="-6">{group.length}</text>{/if}
              {#if body.kind === 'gate'}<text x={x > size / 2 ? -12 : 12} y="4" text-anchor={x > size / 2 ? 'end' : 'start'}>{body.name}</text>{/if}
            </g>
          {/each}
        </svg>
      </div>
      <div class="places">
        <BubbleCheck {system} from={entry?.to} to={exit?.to} {distance} {lookout} gear={exit?.gear} />
        {#if reference}<p class="dim small"><Rich text={t.explore.interior.distancesFrom(reference.kind === 'gate' ? t.explore.interior.gate(reference.name) : reference.name)} /></p>{/if}
        <div class="list">
          {#each rows as b (b.key)}
            <button class={['item', { on: b === reference }]} onclick={() => (chosen = b.key)}>
              <svg viewBox="-9 -9 18 18" width="16" height="16" aria-hidden="true">{@render glyph(b)}</svg>
              <span class="grow">{b.name}
                {#if b.role}<span class="tag route-tag">{b.role === 'out' ? t.explore.interior.nextJump : t.explore.interior.arriveHere}</span>{/if}
                {#if b.kills.length}<br /><span class="small bad">{t.explore.interior.kills(b.kills.length, ago(b.kills[0]))}</span>{/if}{#if b.pirates}<br /><span class="small dim">{t.explore.interior.pirates(b.pirates)}</span>{/if}{#if b.gear?.length}<br /><span class="small bad">{t.explore.interior.gear(b.gear.map((g) => t.explore.gear[g.gear]).join(', '), ago(b.gear[0].time))}</span>{/if}</span>
              <span class={['num small', away(b) <= DSCAN_AU ? 'bright' : 'dim']}>{b === reference ? '' : `${dec(away(b))} AU`}</span>
            </button>
          {/each}
        </div>
        {#if !seen && system.regionId < 11_000_000}<p class="dim small">{t.explore.interior.waitingKills}</p>{/if}
      </div>
    {/if}
  </div>
</section>
