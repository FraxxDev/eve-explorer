<script lang="ts">
  import { APP_VERSION } from '../../lib/config.ts';
  import { db } from '../../lib/db.ts';
  import { notify, notifyError } from '../../lib/state/notices.svelte.ts';
  import { settings } from '../../lib/state/settings.svelte.ts';
  import Icon from '../../lib/ui/Icon.svelte';
  import type { Preset } from '../fit/editor.svelte.ts';

  let confirming = $state(false);

  async function exportPresets() {
    const presets = await db.all<Preset>('fits');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'eve-explorer', version: APP_VERSION, presets }, null, 2)], { type: 'application/json' }));
    link.download = 'eve-explorer-preset.json';
    link.click();
    URL.revokeObjectURL(link.href);
  }

  async function importPresets(event: Event & { currentTarget: HTMLInputElement }) {
    const file = event.currentTarget.files?.[0];
    if (!file) return;
    try {
      const { app, presets } = JSON.parse(await file.text()) as { app: string; presets: Preset[] };
      if (app !== 'eve-explorer' || !Array.isArray(presets)) throw new Error('non è un file di preset');
      const good = presets.filter((p) => typeof p.id === 'string' && Array.isArray(p.fit?.items) && p.fit.ship?.type_id);
      for (const p of good) await db.set('fits', p.id, { id: p.id, fit: p.fit, updated: Date.now() });
      notify(`${good.length} preset importati`, 'good');
      setTimeout(() => location.reload(), 900);
    } catch (error) {
      notifyError(error, 'Importazione');
    }
  }

  async function wipe() {
    if (!confirming) {
      confirming = true;
      return;
    }
    await db.wipe();
    location.assign(location.pathname);
  }
</script>

<section class="panel">
  <header><h2>Preferenze e condivisione</h2></header>
  <div class="body stack">
    <label class="switch"><input type="checkbox" bind:checked={settings.liveKills} /> Kill in tempo reale sulla mappa (zKillboard)</label>
    <p>Login, preset e preferenze stanno solo in questo browser. La cartella dell'app non contiene niente di tuo: puoi passare lo zip a chi vuoi.</p>
    <div class="row wrap">
      <button class="btn" onclick={exportPresets}><Icon name="save" />Esporta i preset</button>
      <label class="btn file"><Icon name="download" />Importa preset<input type="file" accept="application/json,.json" onchange={importPresets} /></label>
    </div>
    <button class="btn danger" onclick={wipe} onblur={() => (confirming = false)}><Icon name="trash" />{confirming ? 'Sicuro? Cancella login, preset e preferenze' : 'Azzera tutto'}</button>
  </div>
</section>
