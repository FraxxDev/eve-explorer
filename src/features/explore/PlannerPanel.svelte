<script lang="ts">
  import Help from '../../lib/ui/Help.svelte';
  import { game } from '../../lib/state/game.svelte.ts';
  import { intel } from '../../lib/state/intel.svelte.ts';
  import { notifyError } from '../../lib/state/notices.svelte.ts';
  import { pilot } from '../../lib/state/pilot.svelte.ts';
  import { route } from '../../lib/state/route.svelte.ts';
  import { settings } from '../../lib/state/settings.svelte.ts';
  import Icon from '../../lib/ui/Icon.svelte';
  import Score from '../../lib/ui/Score.svelte';
  import SystemSearch from '../../lib/ui/SystemSearch.svelte';
  import { view } from './view.svelte.ts';

  const start = $derived(game.graph.get(settings.startSystem));
  const avoided = $derived(settings.avoid.flatMap((id) => game.graph.get(id) ?? []));

  async function plan() {
    await route.plan();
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
  <header><h2>Pianifica il giro</h2></header>
  <div class="body stack">
    <div class="field">
      <span>Partenza <Help about="start" /></span>
      <div class="row">
        <SystemSearch value={start} placeholder="Sistema di partenza" onpick={(s) => (settings.startSystem = s.id)} />
        {#if pilot.systemId}
          <button class="btn icon" title="Usa la mia posizione" aria-label="Usa la mia posizione" onclick={() => (settings.startSystem = pilot.systemId!)}><Icon name="explore" /></button>
        {/if}
      </div>
    </div>
    <label class="field"><span>Distanza massima: <b class="bright">{settings.maxJumps} salti</b> <Help about="maxJumps" /></span><input type="range" min="5" max="50" bind:value={settings.maxJumps} /></label>
    <label class="field"><span>Sistemi da visitare: <b class="bright">{settings.stops}</b> <Help about="stops" /></span><input type="range" min="3" max="12" bind:value={settings.stops} /></label>
    <label class="field"><span>Sicurezza minima: <b class="bright">{settings.minScore}/100</b> <Help about="minScore" /></span><input type="range" min="40" max="95" step="5" bind:value={settings.minScore} /></label>
    <div class="row"><label class="switch"><input type="checkbox" bind:checked={settings.useWormholes} /> Usa i wormhole Thera/Turnur</label><Help about="wormholes" /></div>
    <div class="row"><label class="switch"><input type="checkbox" bind:checked={settings.returnTrip} /> Calcola anche il ritorno</label><Help about="returnTrip" /></div>
    {#if avoided.length}
      <div class="row wrap">
        <span class="dim small">Da evitare:</span>
        {#each avoided as s (s.id)}
          <button class="tag bad" title="Togli dalle esclusioni" onclick={() => (settings.avoid = settings.avoid.filter((id) => id !== s.id))}>{s.name} ×</button>
        {/each}
      </div>
    {/if}
    <button class="btn primary" onclick={plan} disabled={route.planning || !start}>{route.planning ? 'Calcolo…' : 'Trova i giri più sicuri'}</button>
    {#if route.status}<p class="dim small" role="status">{route.status}</p>{/if}
  </div>
  {#if route.tours.length}
    <h3 class="tours-title">Giri proposti <Help about="tours" /></h3>
    <div class="list tours">
      {#each route.tours as tour, i (i)}
        <button class={['item tour', { on: route.selected === i }]} onclick={() => choose(i)}>
          <Score score={tour.averageScore} />
          <span class="grow">
            <b class="bright">{game.graph.systems[tour.entry].name}</b> <span class="dim">{tour.region}</span><br />
            <span class="small dim">{tour.travelJumps} salti · {tour.stops.length} tappe{#if tour.returnJumps}{' '}· ritorno {tour.returnJumps}{/if} · {tour.pirate}</span>
          </span>
          {#if tour.worst < 50}<span class="bad" title="Punto più rischioso del percorso: {Math.round(tour.worst)}/100"><Icon name="warn" /></span>{/if}
        </button>
      {/each}
    </div>
  {/if}
</section>
