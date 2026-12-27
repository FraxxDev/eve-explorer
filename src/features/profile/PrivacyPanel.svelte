<script lang="ts">
  import { APP_VERSION } from '../../lib/config.ts';
  import { db } from '../../lib/db.ts';
  import { notify, notifyError } from '../../lib/state/notices.svelte.ts';
  import { settings } from '../../lib/state/settings.svelte.ts';
  import Icon from '../../lib/ui/Icon.svelte';
  import type { Preset } from '../fit/editor.svelte.ts';
  import { t } from '../../lib/i18n/index.ts';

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
      if (app !== 'eve-explorer' || !Array.isArray(presets)) throw new Error(t.profile.privacy.notPresetFile);
      const good = presets.filter((p) => typeof p.id === 'string' && Array.isArray(p.fit?.items) && p.fit.ship?.type_id);
      for (const p of good) await db.set('fits', p.id, { id: p.id, fit: p.fit, updated: Date.now() });
      notify(t.profile.privacy.imported(good.length), 'good');
      setTimeout(() => location.reload(), 900);
    } catch (error) {
      notifyError(error, t.profile.privacy.importError);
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
  <header><h2>{t.profile.privacy.title}</h2></header>
  <div class="body stack">
    <label class="switch"><input type="checkbox" bind:checked={settings.liveKills} /> {t.profile.privacy.liveKills}</label>
    <p>{t.profile.privacy.local}</p>
    <div class="row wrap">
      <button class="btn" onclick={exportPresets}><Icon name="save" />{t.profile.privacy.exportPresets}</button>
      <label class="btn file"><Icon name="download" />{t.profile.privacy.importPresets}<input type="file" accept="application/json,.json" onchange={importPresets} /></label>
    </div>
    <button class="btn danger" onclick={wipe} onblur={() => (confirming = false)}><Icon name="trash" />{confirming ? t.profile.privacy.confirmWipe : t.profile.privacy.wipe}</button>
  </div>
</section>
