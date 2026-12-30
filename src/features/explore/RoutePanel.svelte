<script lang="ts">
  import { t } from '../../lib/i18n/index.ts';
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
  import Rich from '../../lib/ui/Rich.svelte';
  import Score from '../../lib/ui/Score.svelte';
  import Sec from '../../lib/ui/Sec.svelte';
  import PilotsInput from './PilotsInput.svelte';
  import { view } from './view.svelte.ts';

  const { systems } = game.graph;
  const next = $derived(route.next === undefined ? undefined : systems[route.next]);
  /** Dal gioco se il personaggio è collegato, altrimenti il punto segnato sulla rotta. */
  const here = $derived(game.graph.get(pilot.systemId ?? 0) ?? systems[route.path[route.progress]]);
  /** Gate del nullsec ancora da raggiungere in warp: è lì che si trovano le bolle. */
  const bubbleGates = $derived(route.remaining.slice(0, -1).flatMap((index, i) => {
    const [from, to] = [systems[index], systems[route.remaining[i + 1]]];
    return from.band === 'null' && game.graph.neighbours[index].includes(to.index) ? [index] : [];
  }));
  const stormy = $derived(route.remaining.filter((i) => intel.electric.has(i)));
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
    notify(t.explore.routePanel.copied, 'good');
  }
</script>

{#snippet prefer()}<Rich text={t.explore.routePanel.prefer(route.rules.style === 'fast' ? 'Prefer Shorter' : 'Prefer Safer')} />{/snippet}

<section class="panel route">
  <header>
    <h2 class="grow">{t.explore.routePanel.title} <span class="dim">{t.explore.routePanel.progress(route.progress, route.path.length - 1)}</span> <Help about="route" /></h2>
    <button class="btn icon quiet" title={t.explore.routePanel.copy} aria-label={t.explore.routePanel.copyAria} onclick={copy}><Icon name="copy" /></button>
    <button class="btn icon quiet" title={t.explore.routePanel.recheck} aria-label={t.explore.routePanel.recheckAria} onclick={() => route.recheck()}><Icon name="refresh" /></button>
    <button class="btn icon quiet" title={t.explore.routePanel.clear} aria-label={t.explore.routePanel.clear} onclick={() => route.clear()}><Icon name="trash" /></button>
  </header>
  <!-- Mentre si chiede conferma il resto lascia il posto: su schermi bassi i pulsanti finirebbero fuori. -->
  {#if here && !asking}
    <button class="here-now" title={pilot.systemId ? t.explore.routePanel.hereLive : t.explore.routePanel.hereMarked} onclick={() => { view.selected = here.index; view.focus([here.index]); }}>
      <Icon name="flag" size={14} /><span class="dim small">{t.explore.routePanel.hereNow}</span><Sec value={here.security} /><b class="grow bright ellipsis">{here.name}</b><span class="dim small ellipsis">{here.region}</span>
    </button>
  {/if}
  {#if next && nextRisk && !asking}
    <button class="next {nextRisk.level}" onclick={() => { view.selected = next.index; view.focus([next.index]); }}>
      <span class="dim small">{t.explore.routePanel.nextJump}</span>
      <span class="row"><Sec value={next.security} /><b class="grow bright">{next.name}</b><Score score={nextRisk.score} /></span>
      {#if nextRisk.level !== 'safe'}<span class="small">{nextRisk.reasons[0]?.text}</span>{/if}
    </button>
  {/if}
  {#if bubbleGates.length && !asking}
    <button class="item small" title={t.explore.routePanel.openFirst} onclick={() => (view.selected = view.inside = bubbleGates[0])}>
      <Icon name="orbit" size={15} /><span class="grow">{t.explore.routePanel.bubbleGates(bubbleGates.length)}</span><span class="dim">{t.explore.routePanel.checkThem}</span>
    </button>
  {/if}
  {#if route.path.length && !asking}<p class="rules dim small">{t.explore.roads.summary(route.rules)}</p>{/if}
  {#if route.proposal && !asking}
    <div class="proposal small stack" role="status">
      <span>{t.explore.routePanel.proposal(route.proposal.extra, route.proposal.avoids === undefined ? undefined : systems[route.proposal.avoids].name)}</span>
      <div class="row"><button class="btn primary grow" onclick={() => route.acceptProposal()}>{t.explore.routePanel.takeProposal}</button><button class="btn" onclick={() => route.declineProposal()}>{t.explore.routePanel.keepRoute}</button></div>
    </div>
  {/if}
  {#if route.dangers.length && !asking}
    {const worst = $derived(systems[route.dangers[0]])}
    <button class="item small danger-warning" title={t.explore.routePanel.showDanger(worst.name)} onclick={() => { view.selected = worst.index; view.focus([worst.index]); }}>
      <Icon name="warn" size={15} /><span class="grow">{t.explore.routePanel.danger(route.dangers.length, route.rules.style === 'safe', worst.name, intel.scoreOf(worst.index))}</span><span class="dim">{t.explore.routePanel.show}</span>
    </button>
  {/if}
  {#if route.fights.length && !asking}
    {const near = $derived(route.fights[0])}
    <button class="item small danger-warning" title={t.explore.routePanel.showDanger(systems[near.system].name)} onclick={() => { view.selected = near.system; view.focus([near.system]); }}>
      <Icon name="warn" size={15} /><span class="grow">{t.explore.routePanel.fight(near.fight.fleet, systems[near.system].name, near.distance, near.fight.kills)}</span><span class="dim">{t.explore.routePanel.show}</span>
    </button>
  {/if}
  {#if stormy.length && !asking}
    <button class="item small storm-warning" title={t.explore.routePanel.showStorm(systems[stormy[0]].name)} onclick={() => { view.selected = stormy[0]; view.focus([stormy[0]]); }}>
      <Icon name="warn" size={15} /><span class="grow">{t.explore.routePanel.storm(new Set(stormy).size)}</span><span class="dim">{t.explore.routePanel.show}</span>
    </button>
  {/if}
  <ol class="body flush list steps">
    {#each route.path as index, i (`${i}:${index}`)}
      {const system = $derived(systems[index])}
      <!-- Al ritorno si può ripassare da una tappa: conta solo la prima volta. -->
      {const stop = $derived(route.path.indexOf(index) === i ? route.stops.indexOf(index) : -1)}
      {const risk = $derived(intel.riskOf(system))}
      {#if i === route.turn + 1}<li class="turn">{t.explore.routePanel.returnLeg(route.path.length - 1 - route.turn)}</li>{/if}
      <li class={['item click', { past: i < route.progress, on: i === route.progress, stop: stop >= 0 }]}>
        <button class="step grow" onclick={() => (view.selected = index)} ondblclick={() => view.focus([index])}>
          <span class="mark">{stop >= 0 ? (route.done.has(index) ? '✓' : stop + 1) : ''}</span>
          <Sec value={system.security} /><span class="grow ellipsis">{system.name}{#if placeName(system)} <span class="place">{placeName(system)}</span>{/if}</span>
        </button>
        {#if stop >= 0}
          <PilotsInput {system} compact />
          <button class={['btn icon quiet', { on: route.done.has(index) }]} title={t.explore.routePanel.markDone} aria-label={t.explore.routePanel.markDoneAria(system.name)} onclick={() => route.toggleDone(index)}><Icon name="check" size={15} /></button>
        {:else if i !== route.progress}
          <button class="btn icon quiet here" title={t.explore.routePanel.here} aria-label={t.explore.routePanel.hereAria(system.name)} onclick={() => route.moveTo(i)}><Icon name="flag" size={14} /></button>
        {/if}
        <Score score={risk.score} />
      </li>
    {/each}
  </ol>
  <footer>
    {#if pilot.session && asking}
      <div class="note warn stack" role="alertdialog" aria-label={t.explore.routePanel.confirmAria}>
        <p><b class="bright">{t.explore.routePanel.willErase}</b>{t.explore.routePanel.replaced}{asking === 'always' ? t.explore.routePanel.everyTime : ''}{t.explore.routePanel.irreversible}</p>
        {#if settings.autopilot !== 'none'}<p>{@render prefer()}</p>{/if}
        <div class="row"><button class="btn grow" onclick={() => (asking = undefined)}>{t.explore.cancel}</button><button class="btn primary grow" onclick={confirmSend}>{asking === 'always' ? t.explore.routePanel.enable : t.explore.routePanel.replace}</button></div>
      </div>
    {:else if pilot.session}
      <button class="btn primary" onclick={() => (asking = 'once')} disabled={courier.sending || route.remaining.length < 2}><Icon name="send" />{courier.sending ? t.explore.routePanel.sending : t.explore.routePanel.send}</button>
      <div class="row auto"><label class="switch"><input type="checkbox" checked={settings.autoSend} onchange={toggleAuto} /> {t.explore.routePanel.autoSend}</label><Help about="autoSend" /></div>
      <div class="field auto">
        <span>{t.explore.routePanel.autopilot} <Help about="autopilot" /></span>
        <select class="input" aria-label={t.explore.routePanel.autopilotAria} bind:value={settings.autopilot}>
          <option value="high">{t.explore.routePanel.autopilotHigh}</option>
          <option value="null">{t.explore.routePanel.autopilotNull}</option>
          <option value="none">{t.explore.routePanel.autopilotNone}</option>
        </select>
        {#if settings.autopilot !== 'none'}<p class="note warn small">{@render prefer()}</p>{/if}
        {#if settings.autopilot === 'null'}<p class="note bad small">{t.explore.routePanel.autopilotRisk}</p>{/if}
      </div>
    {:else}
      <p class="dim small">{t.explore.routePanel.withBefore} <a href="#/profile">{t.explore.routePanel.eveLogin}</a> {t.explore.routePanel.withAfter}</p>
    {/if}
  </footer>
</section>
