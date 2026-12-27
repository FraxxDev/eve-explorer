<script lang="ts">
  import './fit.css';
  import { onMount } from 'svelte';
  import { saveFitting } from '../../lib/api/character.ts';
  import { computeStats, startEngine, toEsi, toText, type FitStats as Stats } from '../../lib/fitting/engine.ts';
  import { notify, notifyError } from '../../lib/state/notices.svelte.ts';
  import { pilot } from '../../lib/state/pilot.svelte.ts';
  import { settings } from '../../lib/state/settings.svelte.ts';
  import Dock from '../../lib/ui/Dock.svelte';
  import Help from '../../lib/ui/Help.svelte';
  import Icon from '../../lib/ui/Icon.svelte';
  import CargoEditor from './CargoEditor.svelte';
  import { editor } from './editor.svelte.ts';
  import FitBrowser from './FitBrowser.svelte';
  import FitPrices from './FitPrices.svelte';
  import FitRing from './FitRing.svelte';
  import FitStats from './FitStats.svelte';
  import SlotEditor from './SlotEditor.svelte';

  let ready = $state(false);

  onMount(async () => {
    try {
      await startEngine();
      ready = true;
    } catch (error) {
      notifyError(error, 'Motore dei fit');
    }
    await editor.load();
  });

  const result = $derived.by((): { stats?: Stats; error?: string } => {
    if (!ready) return {};
    try {
      return { stats: computeStats(editor.fit, pilot.skillsFor(settings.skillMode)) };
    } catch (error) {
      return { error: error instanceof Error ? error.message : String(error) };
    }
  });

  async function copy() {
    await navigator.clipboard.writeText(toText(editor.fit));
    notify('Fit copiato. Nel gioco: Fitting, chiave inglese, freccia in basso a sinistra, "Import from Clipboard"', 'good');
  }

  async function saveInGame() {
    try {
      await saveFitting(pilot.access!, toEsi(editor.fit));
      notify('Fit salvato nel gioco', 'good');
    } catch (error) {
      notifyError(error, 'Salvataggio nel gioco');
    }
  }
</script>

{#snippet browser()}<FitBrowser />{/snippet}

{#snippet fitting()}
  <section class="panel fitting">
    <header>
      <input class="input name" aria-label="Nome del fit" value={editor.fit.name} onchange={(e) => editor.rename(e.currentTarget.value)} />
      <span class="dim">{editor.hull.name}{editor.dirty ? ' · modificato' : ''}</span>
      <span class="grow"></span>
      <button class="btn" onclick={copy} disabled={!ready}><Icon name="copy" />Copia</button><Help about="copyFit" />
      {#if pilot.session}<button class="btn" onclick={saveInGame} disabled={!ready}><Icon name="send" />Nel gioco</button><Help about="sendFit" />{/if}
      {#if editor.presetId}<button class="btn" onclick={() => editor.save(true)}><Icon name="plus" />Duplica</button>{/if}
      <button class="btn primary" onclick={() => editor.save()}><Icon name="save" />Salva</button>
    </header>
    <div class="ring-space"><FitRing stats={result.stats} /></div>
    <SlotEditor />
  </section>
{/snippet}

{#snippet stats()}
  {#if result.stats}<FitStats stats={result.stats} />
  {:else}<section class="panel"><p class="empty">{result.error ?? 'Carico i dati delle navi…'}</p></section>{/if}
{/snippet}
{#snippet hold()}<CargoEditor />{/snippet}
{#snippet prices()}<FitPrices />{/snippet}

<Dock page="fit" columns={[{ width: 290, panels: [{ id: 'browser' }] }, { panels: [{ id: 'fitting' }] }, { width: 340, panels: [{ id: 'stats' }, { id: 'hold' }, { id: 'prices' }] }]} panels={[
  { id: 'fitting', title: 'Fit aperto', view: fitting, min: 320 },
  { id: 'stats', title: 'Statistiche', view: stats, fit: true, min: 200 },
  { id: 'hold', title: 'Nella stiva', view: hold, fit: true, min: 150 },
  { id: 'prices', title: 'Costo', view: prices, fit: true, min: 130 },
  { id: 'browser', title: 'Navi, moduli e preset', view: browser, min: 240 },
]} />
