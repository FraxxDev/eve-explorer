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

  let importing = $state(false);
  let text = $state('');
  let confirming = $state('');

  function importText() {
    try {
      editor.replace(parseFit(text));
      text = '';
      importing = false;
    } catch (error) {
      notifyError(error, 'Fit non riconosciuto');
    }
  }

  async function importFromGame() {
    try {
      const fittings = await getFittings(pilot.access!);
      for (const f of fittings) await editor.importFromGame(parseFit(JSON.stringify(f)), f.fitting_id);
      notify(`${fittings.length} fit importati dal gioco`, 'good');
    } catch (error) {
      notifyError(error, 'Importazione');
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
  <p class="dim small">I preset non si aggiornano da soli <Help about="presets" /></p>
  <div class="row">
    <button class={['btn grow', { on: importing }]} onclick={() => (importing = !importing)}><Icon name="download" />Incolla un fit</button><Help about="pasteFit" />
    {#if pilot.session}<button class="btn grow" onclick={importFromGame}><Icon name="profile" />{editor.presets.some((p) => p.gameId) ? 'Aggiorna dal gioco' : 'Dal gioco'}</button>{/if}
  </div>
  {#if importing}
    <p class="small">Nel gioco: finestra Fitting (Alt+F), icona della chiave inglese, freccia verso l'alto in basso a sinistra, "Copy to Clipboard". Poi incolla qui con Ctrl+V.</p>
    <textarea class="input" bind:value={text} placeholder={'[Heron, Nome]\nNanofiber Internal Structure I\n…'} aria-label="Testo del fit"></textarea>
    <button class="btn primary" onclick={importText} disabled={!text.trim()}>Apri il fit</button>
  {/if}
</div>
<div class="body flush list">
  {#each editor.presets as preset (preset.id)}
    <div class={['item click', { on: editor.presetId === preset.id }]}>
      <TypeIcon id={preset.fit.ship.type_id} name={game.typeName(preset.fit.ship.type_id)} size={32} />
      <button class="open grow" onclick={() => editor.open(preset)}>{preset.fit.name}<br /><span class="dim small">{game.typeName(preset.fit.ship.type_id)} · {preset.gameId ? 'letto dal gioco' : 'salvato'} {ago(preset.updated)}</span></button>
      <button class={['btn icon quiet', { on: settings.defaultFit === preset.id }]} title="Apri sempre questo" aria-label="Imposta {preset.fit.name} come predefinito"
        onclick={() => (settings.defaultFit = settings.defaultFit === preset.id ? '' : preset.id)}><Icon name="star" size={16} /></button>
      <button class={['btn quiet danger', { icon: confirming !== preset.id }]} aria-label="Elimina {preset.fit.name}" onclick={() => remove(preset)} onblur={() => (confirming = '')}>
        {#if confirming === preset.id}Elimina?{:else}<Icon name="trash" size={16} />{/if}
      </button>
    </div>
  {:else}
    <p class="empty">Nessun preset. Scegli una nave, modifica il fit e premi Salva.</p>
  {/each}
</div>
