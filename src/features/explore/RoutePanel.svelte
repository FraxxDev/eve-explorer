<script lang="ts">
  import Help from '../../lib/ui/Help.svelte';
  import { courier } from '../../lib/state/courier.svelte.ts';
  import { game } from '../../lib/state/game.svelte.ts';
  import { intel } from '../../lib/state/intel.svelte.ts';
  import { notify } from '../../lib/state/notices.svelte.ts';
  import { placeName } from '../../lib/state/places.ts';
  import { pilot } from '../../lib/state/pilot.svelte.ts';
  import { route } from '../../lib/state/route.svelte.ts';
  import { settings } from '../../lib/state/settings.svelte.ts';
  import Icon from '../../lib/ui/Icon.svelte';
  import Score from '../../lib/ui/Score.svelte';
  import Sec from '../../lib/ui/Sec.svelte';
  import PilotsInput from './PilotsInput.svelte';
  import { view } from './view.svelte.ts';

  const { systems } = game.graph;
  const next = $derived(route.next === undefined ? undefined : systems[route.next]);
  /** Gate del nullsec ancora da raggiungere in warp: è lì che si trovano le bolle. */
  const bubbleGates = $derived(route.remaining.slice(0, -1).flatMap((index, i) => {
    const [from, to] = [systems[index], systems[route.remaining[i + 1]]];
    return from.band === 'null' && game.graph.neighbours[index].includes(to.index) ? [index] : [];
  }));
  const nextRisk = $derived(next && intel.riskOf(next));

  /** Cosa aspetta la conferma: l'app non può vedere se nel gioco c'è già una rotta. */
  let asking = $state<'once' | 'always' | undefined>();

  function confirmSend() {
    if (asking === 'always') settings.autoSend = true;
    else void courier.send();
    asking = undefined;
  }

  function toggleAuto(event: Event & { currentTarget: HTMLInputElement }) {
    if (event.currentTarget.checked) {
      event.currentTarget.checked = false;
      asking = 'always';
    } else settings.autoSend = false;
  }

  async function copy() {
    await navigator.clipboard.writeText(route.path.map((i) => systems[i].name).join('\n'));
    notify('Elenco dei sistemi copiato', 'good');
  }
</script>

<section class="panel route">
  <header>
    <h2 class="grow">Rotta <span class="dim">{route.progress}/{route.path.length - 1} salti</span> <Help about="route" /></h2>
    <button class="btn icon quiet" title="Copia l'elenco" aria-label="Copia l'elenco dei sistemi" onclick={copy}><Icon name="copy" /></button>
    <button class="btn icon quiet" title="Ricalcola con i rischi attuali" aria-label="Ricalcola la rotta" onclick={() => route.recheck()}><Icon name="refresh" /></button>
    <button class="btn icon quiet" title="Cancella la rotta" aria-label="Cancella la rotta" onclick={() => route.clear()}><Icon name="close" /></button>
  </header>
  {#if next && nextRisk}
    <button class="next {nextRisk.level}" onclick={() => { view.selected = next.index; view.focus([next.index]); }}>
      <span class="dim small">Prossimo salto</span>
      <span class="row"><Sec value={next.security} /><b class="grow bright">{next.name}</b><Score score={nextRisk.score} /></span>
      {#if nextRisk.level !== 'safe'}<span class="small">{nextRisk.reasons[0]?.text}</span>{/if}
    </button>
  {/if}
  {#if bubbleGates.length}
    <button class="item small" title="Apri la mappa interna del primo" onclick={() => (view.selected = view.inside = bubbleGates[0])}>
      <Icon name="orbit" size={15} /><span class="grow">Gate con possibili bolle: {bubbleGates.length}</span><span class="dim">controllali</span>
    </button>
  {/if}
  <ol class="body flush list steps">
    {#each route.path as index, i (`${i}:${index}`)}
      {const system = $derived(systems[index])}
      <!-- Al ritorno si può ripassare da una tappa: conta solo la prima volta. -->
      {const stop = $derived(route.path.indexOf(index) === i ? route.stops.indexOf(index) : -1)}
      {const risk = $derived(intel.riskOf(system))}
      {#if i === route.turn + 1}<li class="turn">Ritorno · {route.path.length - 1 - route.turn} salti</li>{/if}
      <li class={['item click', { past: i < route.progress, on: i === route.progress, stop: stop >= 0 }]}>
        <button class="step grow" onclick={() => (view.selected = index)} ondblclick={() => view.focus([index])}>
          <span class="mark">{stop >= 0 ? (route.done.has(index) ? '✓' : stop + 1) : ''}</span>
          <Sec value={system.security} /><span class="grow ellipsis">{system.name}{#if placeName(system)} <span class="place">{placeName(system)}</span>{/if}</span>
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
    {#if pilot.session && asking}
      <div class="note warn stack" role="alertdialog" aria-label="Conferma l'invio al gioco">
        <p><b class="bright">La rotta che hai in EVE verrà cancellata</b> e sostituita con questa{asking === 'always' ? ', ogni volta che questa cambia, senza chiederlo di nuovo' : ''}. Non si può recuperare.</p>
        <div class="row"><button class="btn grow" onclick={() => (asking = undefined)}>Annulla</button><button class="btn primary grow" onclick={confirmSend}>{asking === 'always' ? 'Attiva' : 'Cancella e imposta'}</button></div>
      </div>
    {:else if pilot.session}
      <button class="btn primary" onclick={() => (asking = 'once')} disabled={courier.sending || route.remaining.length < 2}><Icon name="send" />{courier.sending ? 'Invio…' : 'Imposta nel gioco'}</button>
      <div class="row auto"><label class="switch"><input type="checkbox" checked={settings.autoSend} onchange={toggleAuto} /> Invia da sola quando cambia</label><Help about="autoSend" /></div>
    {:else}
      <p class="dim small">Con il <a href="#/profile">login EVE</a> la rotta va nel gioco e la posizione si aggiorna da sola.</p>
    {/if}
  </footer>
</section>
