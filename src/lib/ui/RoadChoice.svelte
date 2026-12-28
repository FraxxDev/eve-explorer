<script lang="ts">
  /**
   * Come scegliere la strada, uguale ovunque parta un viaggio. Ci sono due scelte: `empty` per i viaggi senza carico e
   * `cargo` per quelli con merce o bottino. Cambiando, giri proposti e rotta attiva si ricalcolano subito.
   */
  import NewMark from '../../app/NewMark.svelte';
  import type { RoadStyle } from '../domain/roads.ts';
  import { t } from '../i18n/index.ts';
  import { game } from '../state/game.svelte.ts';
  import { rulesOf, type Load } from '../state/roads.ts';
  import { route } from '../state/route.svelte.ts';
  import Help from './Help.svelte';
  import Rich from './Rich.svelte';

  const { load }: { load: Load } = $props();
  const STYLES: RoadStyle[] = ['safe', 'fast', 'high'];
  const texts = $derived(t.explore.roads);
  const rules = $derived(rulesOf(load));
  /** Valore sotto il dito: la strada si ricalcola solo quando il cursore si ferma. */
  let moving = $state<number | undefined>();
  const refused = $derived(route.refused?.load === load ? route.refused : undefined);
</script>

<div class="road-choice">
  <span class="small">{load === 'cargo' ? texts.withCargo : texts.withoutCargo} <Help about={load === 'cargo' ? 'cargoRoads' : 'roads'} />{#if load === 'cargo'}{' '}<NewMark id="cargoRoads" />{/if}</span>
  <div class="roads" role="group" aria-label={load === 'cargo' ? texts.withCargo : texts.withoutCargo}>
    {#each STYLES as style (style)}
      <button class={['btn', { on: rules.style === style }]} aria-pressed={rules.style === style} disabled={route.planning} onclick={() => route.changeRoads(load, { style })}>{texts[style]}</button>
    {/each}
  </div>
  {#if refused}
    <div class="note warn small stack" role="alert">
      <span>{t.route.noHighRoad(game.graph.systems[refused.to].name)}</span>
      <button class="btn" onclick={() => route.retrySafer()}>{texts.useSafer}</button>
    </div>
  {/if}
  <label class="field"><span><Rich text={texts.minScore(moving ?? rules.minScore)} /> <Help about="minScore" /></span>
    <input type="range" min="40" max="95" step="5" value={rules.minScore} disabled={route.planning || rules.style !== 'safe'} oninput={(e) => (moving = e.currentTarget.valueAsNumber)} onchange={(e) => { moving = undefined; route.changeRoads(load, { minScore: e.currentTarget.valueAsNumber }); }} /></label>
  {#if rules.style !== 'safe'}<p class="dim small">{rules.style === 'fast' ? texts.fastNote : texts.highNote}</p>{/if}
  <p class="dim small">{load === 'cargo' ? texts.cargoScope : texts.emptyScope}</p>
</div>
