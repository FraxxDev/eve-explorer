<script lang="ts">
  import Dock from '../../lib/ui/Dock.svelte';
  import Help from '../../lib/ui/Help.svelte';
  import './sites.css';
  import { t } from '../../lib/i18n/index.ts';
  import { parseSignatures, type Verdict } from '../../lib/domain/sites.ts';
  import { parseDscan, summarize, type AlertKind } from '../../lib/domain/dscan.ts';
  import { game } from '../../lib/state/game.svelte.ts';
  import { REFERENCE, TIPS, WORDS } from './reference.ts';
  import { pilot } from '../../lib/state/pilot.svelte.ts';
  import { sleeperDanger } from '../../lib/domain/wormholes.ts';
  import WormholeInfo from './WormholeInfo.svelte';
  import { wormholes } from './wormholes.svelte.ts';

  const LABELS: Record<Verdict, string> = t.sites.verdicts;
  let text = $state('');
  const signatures = $derived(parseSignatures(text));
  let wormholeName = $state('');
  wormholes.need();
  /** Il sistema in cui ti trovi, se è un wormhole. */
  const here = $derived(pilot.systemId ? wormholes.data?.get(pilot.systemId) : undefined);
  const wormhole = $derived(wormholeName.trim() ? wormholes.data?.find(wormholeName) : here);
  /** Pericolo degli Sleeper nel wormhole scelto, per i siti che ne hanno. */
  const danger = $derived(wormhole && sleeperDanger(wormhole.wormholeClass));

  let scan = $state('');
  const scanned = $derived(parseDscan(scan));
  const summary = $derived(summarize(scanned, game.describe));
  /** Bolle, chi le lancia e chi ti cerca sono pericoli; capital e navi occultabili sono da tenere d'occhio. */
  const placed = $derived([[t.sites.dscan.deployables, summary.deployables], [t.sites.dscan.structures, summary.structures]] as const);
  const DANGER: Record<AlertKind, 'bad' | 'warn'> = { bubble: 'bad', warpStopper: 'bad', combatProbes: 'bad', capitals: 'warn', cloaky: 'warn' };
</script>

{#snippet finder()}
  <section class="panel">
    <header><h2>{t.sites.finderTitle} <Help about="siteKinds" /></h2></header>
    <div class="body stack">
      <p class="dim">{t.sites.finderHint}</p>
      <textarea class="input" bind:value={text} placeholder="Ruined Sansha Crystal Quarry" aria-label={t.sites.finderLabel} spellcheck="false"></textarea>
      {#each signatures as s, i (i)}
        <article class="site {s.info?.verdict ?? 'pending'}">
          <div class="row"><b class="bright grow">{s.id} {s.name || s.group || t.sites.signature}</b><span class="verdict">{s.info ? LABELS[s.info.verdict] : t.sites.toScan}</span></div>
          <p>{#if s.info}{s.info.title}. {s.info.advice}{:else}{t.sites.keepScanning}{/if}</p>
          {#if danger && s.info?.kind === 'Wormhole'}<p class="small">{wormhole!.name}: {t.sites.wormhole.sleepers[danger]}</p>{/if}
        </article>
      {/each}
    </div>
  </section>
{/snippet}

{#snippet dscan()}
  <section class="panel dscan">
    <header><h2>{t.sites.dscan.title} <Help about="dscan" /></h2></header>
    <div class="body stack">
      <p class="dim">{t.sites.dscan.hint}</p>
      <textarea class="input" bind:value={scan} placeholder="22456	Sabre	Sabre	35 km" aria-label={t.sites.dscan.label} spellcheck="false"></textarea>
      {#if scan.trim() && !scanned.length}
        <p class="note warn">{t.sites.dscan.unread}</p>
      {:else if scanned.length}
        {#each summary.alerts as a (a.kind)}<p class="note {DANGER[a.kind]}">{t.sites.dscan.alerts[a.kind](a.onGrid + a.offGrid, a.onGrid)}</p>{/each}
        {#if summary.classes.length}
          <p class="bright">{t.sites.dscan.ships(summary.ships.onGrid + summary.ships.offGrid, summary.ships.onGrid, summary.ships.offGrid)}</p>
          <table class="table"><thead><tr><th>{t.sites.dscan.columns.kind}</th><th class="num">{t.sites.dscan.columns.grid}</th><th class="num">{t.sites.dscan.columns.far}</th><th>{t.sites.dscan.columns.ships}</th></tr></thead><tbody>
            {#each summary.classes as c (c.name)}
              <tr><td class="bright">{c.name}</td><td class="num">{c.onGrid || ''}</td><td class="num">{c.offGrid || ''}</td><td class="dim">{c.types.map((ty) => (ty.count > 1 ? `${ty.name} ×${ty.count}` : ty.name)).join(', ')}</td></tr>
            {/each}
          </tbody></table>
        {:else}<p class="dim">{t.sites.dscan.noShips}</p>{/if}
        {#each placed as [title, list] (title)}
          {#if list.length}
            <h3 class="part">{title}</h3>
            <ul class="scan-list">{#each list as o (o.name)}<li><span class="grow">{o.name}</span><span class="dim">{o.onGrid ? `${t.sites.dscan.columns.grid} ${o.onGrid}` : ''} {o.offGrid ? `${t.sites.dscan.columns.far} ${o.offGrid}` : ''}</span></li>{/each}</ul>
          {/if}
        {/each}
        <p class="dim small">{t.sites.dscan.extra(summary.probes, summary.drones, summary.others)}</p>
      {/if}
    </div>
  </section>
{/snippet}

{#snippet wormholeView()}
  <section class="panel">
    <header><h2>{t.sites.wormhole.title}</h2></header>
    <div class="body stack">
      <p class="dim">{t.sites.wormhole.hint}</p>
      <input class="input" bind:value={wormholeName} placeholder={here?.name ?? 'J105443'} aria-label={t.sites.wormhole.label} spellcheck="false" />
      {#if wormholes.failure}<p class="note bad">{wormholes.failure}</p>
      {:else if !wormholes.data}<p class="dim">{t.sites.wormhole.loading}</p>
      {:else if wormhole}
        <h3 class="bright">{wormhole.name}{#if wormhole === here} <span class="tag good">{t.sites.wormhole.here}</span>{/if}</h3>
        <WormholeInfo system={wormhole} />
      {:else if wormholeName.trim()}<p class="dim">{t.sites.wormhole.notFound}</p>{/if}
    </div>
  </section>
{/snippet}

{#snippet names()}
  <section class="panel names">
    <header><h2>{t.sites.namesTitle}</h2></header>
    <div class="body flush">
      <table class="table"><thead><tr><th>{t.sites.columns.name}</th><th>{t.sites.columns.where}</th><th>{t.sites.columns.what}</th></tr></thead><tbody>
        {#each REFERENCE as r (r.name)}<tr class="site-row {r.verdict}"><td class="bright">{r.name}</td><td class="dim">{r.where}</td><td><span class="verdict">{LABELS[r.verdict]}</span> {r.why}</td></tr>{/each}
      </tbody></table>
      <h3 class="part">{t.sites.tipsTitle}</h3>
      <ol class="tips">{#each TIPS as tip (tip)}<li>{tip}</li>{/each}</ol>
      <h3 class="part">{t.sites.wordsTitle}</h3>
      <dl class="words">{#each WORDS as [word, meaning] (word)}<div><dt>{word}</dt><dd>{meaning}</dd></div>{/each}</dl>
    </div>
  </section>
{/snippet}

<Dock page="sites" columns={[{ grow: 2, panels: [{ id: 'finder' }, { id: 'dscan' }, { id: 'wormhole' }] }, { grow: 3, panels: [{ id: 'names' }] }]} panels={[
  { id: 'finder', title: t.sites.finderTitle, view: finder },
  { id: 'dscan', title: t.sites.dscan.title, view: dscan },
  { id: 'wormhole', title: t.sites.wormhole.title, view: wormholeView },
  { id: 'names', title: t.sites.namesTitle, view: names },
]} />
