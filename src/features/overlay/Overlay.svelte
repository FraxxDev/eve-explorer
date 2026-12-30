<script lang="ts">
  /**
   * Contenuto della finestrella sopra al gioco (overlay.svelte.ts la apre). Gira in un'altra finestra: niente fumetti
   * né popover, le spiegazioni stanno nei `title`. Più pagine sono colonne affiancate nella stessa finestra.
   */
  import './overlay.css';
  import { tick } from 'svelte';
  import { addPage, jumpsLeft, killsAhead, MAX_PAGES, move, moveTo, reconcile, removePage, shownPages, toggle, type BlockId } from '../../lib/domain/overlay.ts';
  import type { StarSystem } from '../../lib/domain/graph.ts';
  import { parseSignatures, type Verdict } from '../../lib/domain/sites.ts';
  import { t } from '../../lib/i18n/index.ts';
  import { courier } from '../../lib/state/courier.svelte.ts';
  import { game } from '../../lib/state/game.svelte.ts';
  import { intel } from '../../lib/state/intel.svelte.ts';
  import { pilot } from '../../lib/state/pilot.svelte.ts';
  import { route } from '../../lib/state/route.svelte.ts';
  import { settings } from '../../lib/state/settings.svelte.ts';
  import { ago, riskColor, securityText } from '../../lib/ui/format.ts';
  import Icon, { type IconName } from '../../lib/ui/Icon.svelte';
  import Score from '../../lib/ui/Score.svelte';
  import Sec from '../../lib/ui/Sec.svelte';
  import { hyprlandGuide, hyprlandHook, OVERLAY_SIZE, PAGE_WIDTH } from './hyprland.ts';
  import BetaMark from '../../app/beta/BetaMark.svelte';

  const { win }: { win: Window } = $props();

  /** Nomi dei sistemi scritti sotto la striscia della rotta. */
  const AHEAD = 3;
  /** Quadratini della striscia: oltre, la rotta continua ma non si disegna. */
  const STRIP = 40;
  /** Quanto resta evidenziato l'avviso di una kill appena arrivata. */
  const FLASH = 4000;
  /** Altezza massima quando la finestra si adatta al contenuto, rispetto allo schermo. */
  const MAX_SHARE = 0.75;

  const { systems } = game.graph;
  const layout = $derived(reconcile(settings.overlay));
  const pages = $derived(shownPages(layout));
  const blocks = $derived(pages.flat());
  const compact = $derived(layout.compact);
  let editing = $state(false);
  let root: HTMLDivElement;

  // L'orologio usa i timer della finestrella: resta visibile mentre la pagina dell'app è dietro al gioco.
  let now = $state(Date.now());
  $effect(() => {
    const timer = win.setInterval(() => (now = Date.now()), 30_000);
    return () => win.clearInterval(timer);
  });

  const hereIndex = $derived(game.graph.get(pilot.systemId ?? 0)?.index ?? route.path[route.progress]);
  const here = $derived(hereIndex === undefined ? undefined : systems[hereIndex]);
  const next = $derived(route.next === undefined ? undefined : systems[route.next]);
  const nextRisk = $derived(next && intel.riskOf(next));
  const ahead = $derived(route.remaining.slice(1));
  const jumps = $derived(jumpsLeft(route.remaining, route.stops, route.done));

  const routeKills = $derived.by(() => {
    void intel.version;
    return killsAhead(route.remaining, (i) => intel.killsIn(systems[i].id), now);
  });
  const killed = $derived(new Set(routeKills.map((k) => k.system)));
  const camp = $derived(route.camps[0]);
  const stormy = $derived(new Set(route.remaining.filter((i) => intel.electric.has(i))).size);
  const calm = $derived(!routeKills.length && camp === undefined && !route.dangers.length && !route.fights.length && !stormy && !route.proposal);

  // Una kill nuova sulla rotta accende il bordo per qualche secondo; quelle già presenti all'apertura no.
  const seen = new Set<number>();
  let first = true;
  let flashing = $state(false);
  $effect(() => {
    const fresh = routeKills.filter(({ kill }) => !seen.has(kill.id));
    fresh.forEach(({ kill }) => seen.add(kill.id));
    if (first) return void (first = false);
    if (!fresh.length) return;
    flashing = true;
    win.setTimeout(() => (flashing = false), FLASH);
  });

  const isStop = $derived(hereIndex !== undefined && route.stops.includes(hereIndex));
  const canSend = $derived(!!pilot.session && route.remaining.length >= 2);
  let asking = $state(false);
  const hasActions = $derived(isStop || (canSend && !settings.autoSend) || (!!pilot.session && settings.autoSend && route.path.length > 0));

  function send() {
    asking = false;
    void courier.send();
  }

  /** Blocchi che senza una rotta non hanno niente da mostrare. */
  const ROUTE_BLOCKS: BlockId[] = ['next', 'ahead', 'jumps', 'alerts', 'actions'];
  const needsRoute = $derived(!route.path.length && blocks.some((id) => ROUTE_BLOCKS.includes(id)));

  // I siti si incollano ovunque nella finestrella: niente campo da centrare col mouse.
  const LABELS: Record<Verdict, string> = t.sites.verdicts;
  let pasted = $state('');
  const signatures = $derived(parseSignatures(pasted));
  $effect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const text = event.clipboardData?.getData('text');
      if (!blocks.includes('sites') || !text?.trim()) return;
      event.preventDefault();
      pasted = text;
    };
    win.document.addEventListener('paste', onPaste);
    return () => win.document.removeEventListener('paste', onPaste);
  });

  // Su Linux un compositor a tiling (Hyprland) ignora la misura chiesta e affianca la finestrella alle altre:
  // lì serve un comando nella sua configurazione. Si guarda una volta sola, appena aperta.
  const LINUX = /Linux/.test(navigator.userAgent) && !/Android/.test(navigator.userAgent);
  /** Tolleranza sulla misura chiesta: oltre, l'ha decisa il compositor. */
  const TILED = 1.4;
  let tiled = $state(false);
  let copied = $state(false);
  const hook = hyprlandHook(t.overlay.title, t.overlay.hyprland.comment);
  $effect(() => {
    if (!LINUX) return;
    const timer = win.setTimeout(() => (tiled = win.innerWidth > OVERLAY_SIZE.width * TILED || win.innerHeight > OVERLAY_SIZE.height * TILED), 800);
    return () => win.clearTimeout(timer);
  });

  async function copyHook() {
    try {
      await win.navigator.clipboard.writeText(hook);
      copied = true;
    } catch {
      // Resta il testo da selezionare a mano.
    }
  }

  /** Prova a cambiare misura alla finestra; se il browser o il compositor non lo permettono, resta com'è. */
  function resize(width: number, height: number) {
    try {
      win.resizeTo(Math.round(width), Math.round(Math.min(height, win.screen.availHeight * MAX_SHARE)));
    } catch {
      // Va bene così: l'utente la ridimensiona dai bordi.
    }
  }

  async function setCompact(value: boolean) {
    settings.overlay = { ...layout, compact: value };
    await tick();
    resize(win.outerWidth, win.outerHeight - win.innerHeight + root.scrollHeight);
  }

  /** Una pagina in più: la finestra prova ad allargarsi per tenerla affiancata. */
  function newPage() {
    settings.overlay = addPage(layout);
    resize(Math.max(win.outerWidth, (PAGE_WIDTH + 20) * (layout.pages.length + 1)), win.outerHeight);
  }

  const showsHere = $derived(blocks.includes('here'));
</script>

<div bind:this={root} class={['overlay', { compact, flashing }]}>
  <BetaMark />
  <header class="ov-bar">
    {#if here && !showsHere}<Sec value={here.security} /><b class="grow ellipsis bright">{here.name}</b>{:else}<span class="grow"></span>{/if}
    {#if !editing}
      <button class="btn icon quiet" title={compact ? t.overlay.larger : t.overlay.smaller} aria-label={compact ? t.overlay.larger : t.overlay.smaller} onclick={() => setCompact(!compact)}><Icon name={compact ? 'plus' : 'minus'} size={14} /></button>
    {/if}
    <button class={['btn icon quiet', { on: editing }]} title={t.overlay.edit} aria-label={t.overlay.edit} aria-pressed={editing} onclick={() => (editing = !editing)}><Icon name="panels" size={14} /></button>
  </header>

  {#if tiled && settings.overlayHyprlandTip && !editing}{@render hyprlandTip()}{/if}
  {#if editing}
    {@render editor()}
  {:else}
    {#if needsRoute}<p class="ov-block dim small">{t.overlay.noRoute}</p>{/if}
    <div class="ov-pages">
      {#each pages as page, p (p)}
        <div class="ov-page">
          {#each page as id (id)}
            {#if id === 'here' && here}{@render hereBlock(here)}
            {:else if id === 'next' && route.path.length}{@render nextBlock()}
            {:else if id === 'ahead' && ahead.length}{@render aheadBlock()}
            {:else if id === 'jumps' && jumps.total > 0}{@render jumpsBlock()}
            {:else if id === 'alerts' && route.path.length && !(calm && compact)}{@render alertsBlock()}
            {:else if id === 'actions' && hasActions}{@render actionsBlock()}
            {:else if id === 'sites'}{@render sitesBlock()}{/if}
          {/each}
        </div>
      {/each}
    </div>
  {/if}
</div>

<!-- Numeri di un sistema con le icone: la spiegazione è nel title. Zero si vede attenuato. -->
{#snippet stat(icon: IconName, value: number, title: string, tone = '')}
  <span class={['ov-stat', tone, { zero: !value }]} {title}><Icon name={icon} size={13} />{value}</span>
{/snippet}

{#snippet activity(system: StarSystem)}
  {const a = $derived.by(() => { void intel.version; return intel.activityOf(system.id); })}
  {const pilots = $derived(intel.pilots[system.id])}
  <div class="ov-stats">
    {@render stat('ship', a.shipKills, t.overlay.activity.ships(a.shipKills), 'bad')}
    {@render stat('pod', a.podKills, t.overlay.activity.pods(a.podKills), 'bad')}
    {@render stat('jumps', a.jumps, t.overlay.activity.jumps(a.jumps))}
    {@render stat('npc', a.npcKills, t.overlay.activity.npc(a.npcKills), 'npc')}
    {#if pilots !== undefined}{@render stat('profile', pilots, t.overlay.activity.pilots(pilots), 'warn')}{/if}
  </div>
{/snippet}

{#snippet systemLine(system: StarSystem, score: number)}
  <div class="row ov-name"><Sec value={system.security} /><b class="grow ellipsis bright" title={system.region}>{system.name}</b><span title={t.overlay.activity.score(score)}><Score {score} /></span></div>
{/snippet}

{#snippet hereBlock(system: StarSystem)}
  {const risk = $derived(intel.riskOf(system))}
  <section class="ov-block">
    {#if !compact}<span class="ov-label">{t.overlay.hereNow}</span>{/if}
    {@render systemLine(system, risk.score)}
    {@render activity(system)}
  </section>
{/snippet}

{#snippet nextBlock()}
  <section class={['ov-block', nextRisk && `risk-${nextRisk.level}`]}>
    {#if next && nextRisk}
      {#if !compact}<span class="ov-label">{t.overlay.nextJump}</span>{/if}
      {@render systemLine(next, nextRisk.score)}
      {#if !compact}{@render activity(next)}{/if}
      {#if nextRisk.level !== 'safe' && nextRisk.reasons[0]}
        <span class="small ov-reason ellipsis" title={nextRisk.reasons.map((r) => r.text).join('\n')}><Icon name="warn" size={12} /> {nextRisk.reasons[0].text}</span>
      {/if}
    {:else}
      <span class="good small"><Icon name="check" size={13} /> {t.overlay.arrived}</span>
    {/if}
  </section>
{/snippet}

<!-- La rotta come una fila di quadratini colorati per sicurezza: tappe con un bordo, kill recenti con un punto. -->
{#snippet aheadBlock()}
  <section class="ov-block">
    {#if !compact}<span class="ov-label">{t.overlay.blocks.ahead}</span>{/if}
    <ol class="ov-strip">
      {#each ahead.slice(0, STRIP) as index, i (`${i}:${index}`)}
        {const system = $derived(systems[index])}
        {const score = $derived(intel.scoreOf(index))}
        {const stop = $derived(route.stops.includes(index) && !route.done.has(index))}
        <li class={['ov-cell', { stop, killed: killed.has(index), back: route.progress + 1 + i > route.turn }]} style:--c={riskColor(score)} title={`${t.overlay.strip(system.name, securityText(system.security), score)}${stop ? ` · ${t.overlay.stopMark}` : ''}`}></li>
      {/each}
    </ol>
    {#if !compact}
      <ol class="ov-names small">
        {#each ahead.slice(0, AHEAD) as index, i (`${i}:${index}`)}
          {const system = $derived(systems[index])}
          <li><Sec value={system.security} /> {system.name}</li>
        {/each}
      </ol>
    {/if}
  </section>
{/snippet}

{#snippet jumpsBlock()}
  <section class="ov-block ov-jumps">
    <span class="ov-count"><b>{jumps.total}</b><span class="dim small">{t.overlay.toEnd(route.home !== undefined)}</span></span>
    {#if jumps.stop}<span class="ov-count"><b>{jumps.stop.jumps}</b><span class="dim small ellipsis">{t.overlay.toStop(systems[jumps.stop.system].name)}</span></span>{/if}
  </section>
{/snippet}

{#snippet alertsBlock()}
  <section class="ov-block ov-alerts small">
    {#each routeKills.slice(0, compact ? 1 : 3) as { kill, system, distance } (kill.id)}
      {const where = $derived(distance === 0 ? t.overlay.killHere : t.overlay.jumpsShort(distance))}
      <p class="row bad" title={t.overlay.killTitle(game.typeName(kill.victimShip), systems[system].name, distance === 0 ? t.route.inYourSystem : t.route.jumpsAway(distance), ago(kill.time, now))}>
        <Icon name="ship" size={13} /><span class="grow ellipsis">{systems[system].name} · {where}</span><span class="dim">{ago(kill.time, now)}</span>
      </p>
    {/each}
    {#if camp !== undefined}<p class="row bad" title={t.overlay.campTitle(systems[camp].name)}><Icon name="warn" size={13} /><span class="grow ellipsis">{t.overlay.camp(systems[camp].name)}</span></p>{/if}
    {#if route.fights.length}
      {const near = $derived(route.fights[0])}
      {const where = $derived(near.distance === 0 ? t.overlay.fightOnRoute : t.overlay.jumpsShort(near.distance))}
      <p class="row bad" title={t.explore.routePanel.fight(near.fight.fleet, systems[near.system].name, near.distance, near.fight.kills)}><Icon name="warn" size={13} /><span class="grow ellipsis">{t.overlay.fight(near.fight.fleet, systems[near.system].name, where)}</span><span class="dim">{near.fight.kills}</span></p>
    {/if}
    {#if route.dangers.length}
      {const worst = $derived(route.dangers[0])}
      <p class="row warn" title={t.explore.routePanel.danger(route.dangers.length, route.rules.style === 'safe', systems[worst].name, intel.scoreOf(worst))}><Icon name="warn" size={13} /><span class="grow ellipsis">{t.overlay.danger(systems[worst].name, intel.scoreOf(worst), route.dangers.length - 1)}</span></p>
    {/if}
    {#if stormy && !compact}<p class="row storm" title={t.explore.routePanel.storm(stormy)}><Icon name="orbit" size={13} /><span class="grow ellipsis">{t.overlay.storm(stormy)}</span></p>{/if}
    {#if route.proposal}
      <p class="warn">{t.explore.routePanel.proposal(route.proposal.extra, route.proposal.avoids === undefined ? undefined : systems[route.proposal.avoids].name)}</p>
      <div class="row"><button class="btn primary grow" onclick={() => route.acceptProposal()}>{t.explore.routePanel.takeProposal}</button><button class="btn grow" onclick={() => route.declineProposal()}>{t.explore.routePanel.keepRoute}</button></div>
    {/if}
    {#if calm}<p class="row good"><Icon name="check" size={13} />{t.overlay.quiet}</p>{/if}
  </section>
{/snippet}

{#snippet actionsBlock()}
  <section class="ov-block">
    {#if asking}
      <!-- Inviare cancella la rotta già impostata nel gioco: si chiede sempre conferma. -->
      <p class="warn small">{t.overlay.replaces}</p>
      <div class="row"><button class="btn grow" onclick={() => (asking = false)}>{t.explore.cancel}</button><button class="btn primary grow" onclick={send}>{t.overlay.replace}</button></div>
    {:else}
      <div class="row wrap">
        {#if canSend && !settings.autoSend}
          <button class="btn grow" disabled={courier.sending} onclick={() => (asking = true)}><Icon name="send" size={14} />{courier.sending ? t.explore.routePanel.sending : t.overlay.send}</button>
        {:else if pilot.session && settings.autoSend}
          <span class="dim small grow">{t.overlay.autoSend}</span>
        {/if}
        {#if isStop && hereIndex !== undefined}
          {const done = $derived(route.done.has(hereIndex))}
          <button class={['btn grow', { on: done }]} aria-pressed={done} onclick={() => route.toggleDone(hereIndex)}><Icon name="check" size={14} />{done ? t.overlay.undoDone : t.overlay.markDone}</button>
        {/if}
      </div>
    {/if}
  </section>
{/snippet}

{#snippet sitesBlock()}
  <section class="ov-block">
    {#if signatures.length}
      <div class="row"><span class="ov-label grow">{t.overlay.blocks.sites}</span><button class="btn icon quiet" title={t.overlay.clearSites} aria-label={t.overlay.clearSites} onclick={() => (pasted = '')}><Icon name="close" size={13} /></button></div>
      <ul class="ov-sites">
        {#each signatures as s, i (i)}
          <li class="row ov-site {s.info?.verdict ?? 'pending'}" title={s.info ? `${s.info.title}. ${s.info.advice}` : t.sites.keepScanning}>
            <span class="ov-verdict">{s.info ? LABELS[s.info.verdict] : '?'}</span>
            <span class="grow ellipsis">{s.id} {s.name || s.group || t.sites.toScan}</span>
          </li>
        {/each}
      </ul>
    {:else}
      <p class="ov-paste dim small">{t.overlay.pasteHint}</p>
    {/if}
  </section>
{/snippet}

{#snippet editor()}
  <section class="ov-block stack">
    <p class="dim small">{t.overlay.editHint}</p>
    {#each layout.pages as page, p (p)}
      <div class="ov-editor">
        {#if layout.pages.length > 1}
          <div class="row"><span class="ov-label grow">{t.overlay.page(p + 1)}</span><button class="btn icon quiet" title={t.overlay.removePage(p + 1)} aria-label={t.overlay.removePage(p + 1)} onclick={() => (settings.overlay = removePage(layout, p))}><Icon name="close" size={13} /></button></div>
        {/if}
        {#each page as id, i (id)}{@render editRow(id, p, i, page.length)}{/each}
        {#if !page.length}<p class="dim small">{t.overlay.emptyPage}</p>{/if}
      </div>
    {/each}
    {#if layout.hidden.length}
      <div class="ov-editor">
        <span class="ov-label">{t.overlay.off}</span>
        {#each layout.hidden as id (id)}{@render editRow(id, -1, 0, 0)}{/each}
      </div>
    {/if}
    {#if layout.pages.length < MAX_PAGES}<button class="btn" onclick={newPage}><Icon name="plus" size={14} />{t.overlay.addPage}</button>{/if}
    <label class="switch small"><input type="checkbox" checked={compact} onchange={(e) => setCompact(e.currentTarget.checked)} /> {t.overlay.smaller}</label>
    <button class="btn primary" onclick={() => (editing = false)}>{t.overlay.done}</button>
  </section>
{/snippet}

<!-- `page` è -1 per i blocchi spenti. -->
{#snippet editRow(id: BlockId, page: number, i: number, count: number)}
  {const name = $derived(t.overlay.blocks[id])}
  <div class="row">
    <label class="switch grow"><input type="checkbox" checked={page >= 0} onchange={() => (settings.overlay = toggle(layout, id))} /> <span class="ellipsis">{name}</span></label>
    {#if page >= 0}
      {#if layout.pages.length > 1}
        {#each layout.pages as _, target (target)}
          <button class={['btn icon quiet ov-to', { on: target === page }]} title={t.overlay.toPage(name, target + 1)} aria-label={t.overlay.toPage(name, target + 1)} aria-pressed={target === page} onclick={() => (settings.overlay = moveTo(layout, id, target))}>{target + 1}</button>
        {/each}
      {/if}
      <button class="btn icon quiet" title={t.overlay.moveUp(name)} aria-label={t.overlay.moveUp(name)} disabled={i === 0} onclick={() => (settings.overlay = move(layout, id, -1))}><Icon name="up" size={14} /></button>
      <button class="btn icon quiet" title={t.overlay.moveDown(name)} aria-label={t.overlay.moveDown(name)} disabled={i === count - 1} onclick={() => (settings.overlay = move(layout, id, 1))}><Icon name="down" size={14} /></button>
    {/if}
  </div>
{/snippet}

{#snippet hyprlandTip()}
  <section class="ov-block ov-tip small">
    <b class="bright">{t.overlay.hyprland.title}</b>
    <p>{t.overlay.hyprland.text}</p>
    <pre class="ov-code">{hook}</pre>
    <div class="row wrap">
      <button class="btn primary grow" onclick={copyHook}><Icon name={copied ? 'check' : 'copy'} size={14} />{copied ? t.overlay.hyprland.copied : t.overlay.hyprland.copy}</button>
      <a class="btn grow" href={hyprlandGuide()} target="_blank" rel="noreferrer">{t.overlay.hyprland.guide}</a>
      <button class="btn grow" onclick={() => (settings.overlayHyprlandTip = false)}>{t.overlay.hyprland.dismiss}</button>
    </div>
  </section>
{/snippet}
