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
  import { t } from '../../lib/i18n/index.ts';

  let ready = $state(false);

  onMount(async () => {
    try {
      await startEngine();
      ready = true;
    } catch (error) {
      notifyError(error, t.fit.page.engineError);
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
    notify(t.fit.page.copied, 'good');
  }

  async function saveInGame() {
    try {
      await saveFitting(pilot.access!, toEsi(editor.fit));
      notify(t.fit.page.savedInGame, 'good');
    } catch (error) {
      notifyError(error, t.fit.page.saveInGameError);
    }
  }
</script>

{#snippet browser()}<FitBrowser />{/snippet}

{#snippet fitting()}
  <section class="panel fitting">
    <header>
      <input class="input name" aria-label={t.fit.page.name} value={editor.fit.name} onchange={(e) => editor.rename(e.currentTarget.value)} />
      <span class="dim">{editor.hull.name}{editor.dirty ? t.fit.page.modified : ''}</span>
      <span class="grow"></span>
      <button class="btn" onclick={copy} disabled={!ready}><Icon name="copy" />{t.fit.page.copy}</button><Help about="copyFit" />
      {#if pilot.session}<button class="btn" onclick={saveInGame} disabled={!ready}><Icon name="send" />{t.fit.page.inGame}</button><Help about="sendFit" />{/if}
      {#if editor.presetId}<button class="btn" onclick={() => editor.save(true)}><Icon name="plus" />{t.fit.page.duplicate}</button>{/if}
      <button class="btn primary" onclick={() => editor.save()}><Icon name="save" />{t.fit.page.save}</button>
    </header>
    <div class="ring-space"><FitRing stats={result.stats} /></div>
    <SlotEditor />
  </section>
{/snippet}

{#snippet stats()}
  {#if result.stats}<FitStats stats={result.stats} />
  {:else}<section class="panel"><p class="empty">{result.error ?? t.fit.page.loading}</p></section>{/if}
{/snippet}
{#snippet hold()}<CargoEditor />{/snippet}
{#snippet prices()}<FitPrices />{/snippet}

<Dock page="fit" columns={[{ width: 290, panels: [{ id: 'browser' }] }, { panels: [{ id: 'fitting' }] }, { width: 340, panels: [{ id: 'stats' }, { id: 'hold' }, { id: 'prices' }] }]} panels={[
  { id: 'fitting', title: t.fit.page.panels.fitting, view: fitting, min: 320 },
  { id: 'stats', title: t.fit.page.panels.stats, view: stats, fit: true, min: 200 },
  { id: 'hold', title: t.fit.page.panels.hold, view: hold, fit: true, min: 150 },
  { id: 'prices', title: t.fit.page.panels.prices, view: prices, fit: true, min: 130 },
  { id: 'browser', title: t.fit.page.panels.browser, view: browser, min: 240 },
]} />
