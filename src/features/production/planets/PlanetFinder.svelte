<script lang="ts">
  /** Dove mettere la colonia: pianeti adatti al prodotto scelto, vicino a un sistema. */
  import { go } from '../../../app/router.svelte.ts';
  import { loadInteriors, type Interiors } from '../../../lib/data/interiors.ts';
  import { StarGraph } from '../../../lib/domain/graph.ts';
  import { factoryPlanets, KINDS, PLANETS, type PlanetKind } from '../../../lib/domain/planets.ts';
  import { t } from '../../../lib/i18n/index.ts';
  import { game } from '../../../lib/state/game.svelte.ts';
  import { intel } from '../../../lib/state/intel.svelte.ts';
  import { settings } from '../../../lib/state/settings.svelte.ts';
  import { int } from '../../../lib/ui/format.ts';
  import Help from '../../../lib/ui/Help.svelte';
  import Score from '../../../lib/ui/Score.svelte';
  import Sec from '../../../lib/ui/Sec.svelte';
  import SystemSearch from '../../../lib/ui/SystemSearch.svelte';
  import { view } from '../../explore/view.svelte.ts';
  import { planner } from './planner.svelte.ts';

  const SHOWN = 60;
  const KIND_OF = new Map(KINDS.map((kind) => [PLANETS[kind].type, kind]));
  let interiors = $state.raw<Interiors | undefined>();
  let failure = $state('');
  let origin = $state(game.graph.get(settings.homeSystem) ?? game.graph.systems[0]);
  $effect(() => {
    loadInteriors().then((all) => (interiors = all), (e) => (failure = e instanceof Error ? e.message : String(e)));
  });

  const kinds = $derived<PlanetKind[]>(planner.extracting ? planner.kinds : factoryPlanets(planner.product, planner.recipes));
  const found = $derived.by(() => {
    if (!interiors) return [];
    const all = interiors;
    const highOnly = settings.planetsBand === 'high';
    const { systems } = game.graph;
    // Con «solo highsec» anche la strada resta in highsec.
    const tree = game.graph.explore(origin.index, { maxHops: settings.planetsJumps, costOf: (i) => (highOnly && systems[i].band !== 'high' ? Infinity : 1) });
    return systems.filter((s) => tree.hops[s.index] >= 0 && Number.isFinite(tree.cost[s.index]) && (!highOnly || s.band === 'high') && s.id < 31_000_000).flatMap((system) => {
      const planets = (all[system.id]?.planets ?? []).flatMap(([index, type, , , , , radius]) => {
        const kind = KIND_OF.get(type);
        return kind && kinds.includes(kind) ? [{ index, kind, radius }] : [];
      }).sort((a, b) => a.radius - b.radius);
      if (!planets.length) return [];
      const groups = kinds.map((kind) => ({ kind, planets: planets.filter((p) => p.kind === kind) })).filter((g) => g.planets.length);
      const path = StarGraph.trace(tree, system.index);
      return [{ system, groups, jumps: path.length - 1, risky: path.slice(1).filter((i) => systems[i].band !== 'high').length, score: intel.riskOf(system).score }];
    }).sort((a, b) => a.jumps - b.jumps || b.score - a.score);
  });

  function open(index: number) {
    view.selected = index;
    view.focus([index]);
    go('explore');
  }
</script>

<section class="panel finder">
  <header><h2 class="grow">{t.planets.panels.finder} <Help about="planetFinder" /></h2><span class="dim small">{t.planets.finder.count(found.length)}</span></header>
  <div class="body flush">
    <div class="options">
      <div class="field"><span>{t.planets.finder.from}</span><SystemSearch value={origin} onpick={(s) => (origin = s)} /></div>
      <label class="field"><span>{t.planets.finder.jumps} <b class="bright">{settings.planetsJumps}</b></span><input type="range" min="0" max="20" bind:value={settings.planetsJumps} /></label>
      <label class="field"><span>{t.planets.finder.band}</span><select class="input" bind:value={settings.planetsBand}><option value="high">{t.planets.finder.high}</option><option value="any">{t.planets.finder.any}</option></select></label>
    </div>
    {#if failure}<p class="note bad">{failure}</p>{/if}
    <table class="table"><thead><tr><th>{t.planets.finder.system}</th><th class="num">{t.planets.finder.jumpsShort}</th><th>{t.planets.finder.planets}</th><th>{t.planets.finder.safety}</th></tr></thead><tbody>
      {#each found.slice(0, SHOWN) as { system, groups, jumps, risky, score } (system.id)}
        <tr><td><Sec value={system.security} /> <button class="link" title={t.planets.finder.show} onclick={() => open(system.index)}>{system.name}</button></td>
          <td class="num">{jumps}{#if risky} <span class="warn small">{t.planets.finder.risky(risky)}</span>{/if}</td>
          <td class="small">{#each groups as g (g.kind)}<div>{t.planets.finder.group(t.planets.kinds[g.kind])} {#each g.planets as p, i (p.index)}{i ? ', ' : ''}<span class="bright" title={t.planets.finder.radius(int(p.radius))}>{p.index}</span>{/each}</div>{/each}</td>
          <td><Score {score} /></td></tr>
      {:else}<tr><td class="dim" colspan="4">{interiors ? t.planets.finder.none : t.planets.finder.loading}</td></tr>{/each}
    </tbody></table>
    {#if found.length > SHOWN}<p class="dim small more">{t.planets.finder.more(found.length - SHOWN)}</p>{/if}
  </div>
</section>
