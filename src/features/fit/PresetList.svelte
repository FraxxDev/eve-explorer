<script lang="ts">
  import { getFittings } from '../../lib/api/character.ts';
  import { parseFit } from '../../lib/fitting/engine.ts';
  import { game } from '../../lib/state/game.svelte.ts';
  import { notify, notifyError } from '../../lib/state/notices.svelte.ts';
  import { pilot } from '../../lib/state/pilot.svelte.ts';
  import { settings } from '../../lib/state/settings.svelte.ts';
  import { ago } from '../../lib/ui/format.ts';
  import Help from '../../lib/ui/Help.svelte';
  import Icon from '../../lib/ui/Icon.svelte';
  import TypeIcon from '../../lib/ui/TypeIcon.svelte';
  import { editor, type Preset } from './editor.svelte.ts';
  import { t } from '../../lib/i18n/index.ts';

  let importing = $state(false);
  let text = $state('');
  let confirming = $state('');

  function importText() {
    try {
      editor.replace(parseFit(text));
      text = '';
      importing = false;
    } catch (error) {
      notifyError(error, t.fit.presets.badFit);
    }
  }

  async function importFromGame() {
    try {
      const fittings = await getFittings(pilot.access!);
      for (const f of fittings) await editor.importFromGame(parseFit(JSON.stringify(f)), f.fitting_id);
      notify(t.fit.presets.imported(fittings.length), 'good');
    } catch (error) {
      notifyError(error, t.fit.presets.importError);
    }
  }

  function remove(preset: Preset) {
    if (confirming !== preset.id) {
      confirming = preset.id;
      return;
    }
    confirming = '';
    void editor.remove(preset);
  }
</script>

<div class="filters">
  <p class="dim small">{t.fit.presets.notAuto} <Help about="presets" /></p>
  <div class="row">
    <button class={['btn grow', { on: importing }]} onclick={() => (importing = !importing)}><Icon name="download" />{t.fit.presets.paste}</button><Help about="pasteFit" />
    {#if pilot.session}<button class="btn grow" onclick={importFromGame}><Icon name="profile" />{editor.presets.some((p) => p.gameId) ? t.fit.presets.refreshFromGame : t.fit.presets.fromGame}</button>{/if}
  </div>
  {#if importing}
    <p class="small">{t.fit.presets.pasteHelp}</p>
    <textarea class="input" bind:value={text} placeholder={t.fit.presets.pasteExample} aria-label={t.fit.presets.textLabel}></textarea>
    <button class="btn primary" onclick={importText} disabled={!text.trim()}>{t.fit.presets.open}</button>
  {/if}
</div>
<div class="body flush list">
  {#each editor.presets as preset (preset.id)}
    <div class={['item click', { on: editor.presetId === preset.id }]}>
      <TypeIcon id={preset.fit.ship.type_id} name={game.typeName(preset.fit.ship.type_id)} size={32} />
      <button class="open grow" onclick={() => editor.open(preset)}>{preset.fit.name}<br /><span class="dim small">{game.typeName(preset.fit.ship.type_id)} · {preset.gameId ? t.fit.presets.readFromGame(ago(preset.updated)) : t.fit.presets.saved(ago(preset.updated))}</span></button>
      <button class={['btn icon quiet', { on: settings.defaultFit === preset.id }]} title={t.fit.presets.alwaysOpen} aria-label={t.fit.presets.setDefault(preset.fit.name!)}
        onclick={() => (settings.defaultFit = settings.defaultFit === preset.id ? '' : preset.id)}><Icon name="star" size={16} /></button>
      <button class={['btn quiet danger', { icon: confirming !== preset.id }]} aria-label={t.fit.presets.remove(preset.fit.name!)} onclick={() => remove(preset)} onblur={() => (confirming = '')}>
        {#if confirming === preset.id}{t.fit.presets.confirmRemove}{:else}<Icon name="trash" size={16} />{/if}
      </button>
    </div>
  {:else}
    <p class="empty">{t.fit.presets.empty}</p>
  {/each}
</div>
