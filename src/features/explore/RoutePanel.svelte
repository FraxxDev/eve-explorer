<script lang="ts">
  import { sendRoute } from '../../lib/api/character.ts';
  import { game } from '../../lib/state/game.svelte.ts';
  import { intel } from '../../lib/state/intel.svelte.ts';
  import { notify, notifyError } from '../../lib/state/notices.svelte.ts';
  import { pilot } from '../../lib/state/pilot.svelte.ts';
  import { route } from '../../lib/state/route.svelte.ts';
  import Icon from '../../lib/ui/Icon.svelte';
  import Score from '../../lib/ui/Score.svelte';
  import Sec from '../../lib/ui/Sec.svelte';
  import PilotsInput from './PilotsInput.svelte';
  import { view } from './view.svelte.ts';

  const { systems } = game.graph;
  const next = $derived(route.next === undefined ? undefined : systems[route.next]);
  const nextRisk = $derived(next && intel.riskOf(next));
  let sending = $state(false);

  async function send() {
    if (!pilot.access) return;
    sending = true;
    try {
      // Ogni sistema è un waypoint: il gioco segue esattamente questo percorso.
      await sendRoute(pilot.access, route.remaining.slice(1).map((i) => systems[i].id));
      notify('Rotta impostata nel gioco', 'good');
    } catch (error) {
      notifyError(error, 'Invio della rotta');
    } finally {
      sending = false;
    }
  }

  async function copy() {
    await navigator.clipboard.writeText(route.path.map((i) => systems[i].name).join('\n'));
    notify('Elenco dei sistemi copiato', 'good');
  }
</script>

<section class="panel route">
  <header>
    <h2 class="grow">Rotta <span class="dim">{route.progress}/{route.path.length - 1} salti</span></h2>
    <button class="btn icon quiet" title="Copia l'elenco" aria-label="Copia l'elenco dei sistemi" onclick={copy}><Icon name="copy" /></button>
    <button class="btn icon quiet" title="Ricalcola con i rischi attuali" aria-label="Ricalcola la rotta" onclick={() => route.reroute()}><Icon name="refresh" /></button>
    <button class="btn icon quiet" title="Cancella la rotta" aria-label="Cancella la rotta" onclick={() => route.clear()}><Icon name="close" /></button>
  </header>
  {#if next && nextRisk}
    <button class="next {nextRisk.level}" onclick={() => { view.selected = next.index; view.focus([next.index]); }}>
      <span class="dim small">Prossimo salto</span>
      <span class="row"><Sec value={next.security} /><b class="grow bright">{next.name}</b><Score score={nextRisk.score} /></span>
      {#if nextRisk.level !== 'safe'}<span class="small">{nextRisk.reasons[0]?.text}</span>{/if}
    </button>
  {/if}
  <ol class="body flush list steps">
    {#each route.path as index, i (`${i}:${index}`)}
      {const system = $derived(systems[index])}
      {const stop = $derived(route.stops.indexOf(index))}
      {const risk = $derived(intel.riskOf(system))}
      <li class={['item click', { past: i < route.progress, on: i === route.progress, stop: stop >= 0 }]}>
        <button class="step grow" onclick={() => (view.selected = index)} ondblclick={() => view.focus([index])}>
          <span class="mark">{stop >= 0 ? (route.done.has(index) ? '✓' : stop + 1) : ''}</span>
          <Sec value={system.security} /><span class="grow ellipsis">{system.name}</span>
        </button>
        {#if stop >= 0}
          <PilotsInput {system} compact />
          <button class={['btn icon quiet', { on: route.done.has(index) }]} title="Segna come esplorato" aria-label="Segna {system.name} come esplorato" onclick={() => route.toggleDone(index)}><Icon name="check" size={15} /></button>
        {:else if i !== route.progress}
          <button class="btn icon quiet here" title="Sono qui" aria-label="Sono in {system.name}" onclick={() => (route.progress = i)}><Icon name="flag" size={14} /></button>
        {/if}
        <Score score={risk.score} />
      </li>
    {/each}
  </ol>
  <footer>
    {#if pilot.session}
      <button class="btn primary" onclick={send} disabled={sending || route.remaining.length < 2}><Icon name="send" />{sending ? 'Invio…' : 'Imposta nel gioco'}</button>
    {:else}
      <p class="dim small">Con il <a href="#/profile">login EVE</a> la rotta va nel gioco e la posizione si aggiorna da sola.</p>
    {/if}
  </footer>
</section>
