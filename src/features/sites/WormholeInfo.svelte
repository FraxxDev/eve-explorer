<script lang="ts">
  /** Classe, pericolo degli NPC ed effetto di un sistema wormhole. */
  import { t } from '../../lib/i18n/index.ts';
  import Help from '../../lib/ui/Help.svelte';
  import { classKind, sleeperDanger, type WormholeSystem } from '../../lib/domain/wormholes.ts';

  const { system }: { system: WormholeSystem } = $props();
  const texts = t.sites.wormhole;
  const kind = $derived(classKind(system.wormholeClass));
  const danger = $derived(sleeperDanger(system.wormholeClass));
  const signed = (n: number) => `${n > 0 ? '+' : ''}${n}%`;
</script>

<div class="wormhole-info stack">
  <p><b class="bright">{kind === 'normal' ? texts.classes.normal(system.wormholeClass) : texts.classes[kind]}</b> <Help about="wormholeClass" /> <span class="dim">{texts.about[kind]}</span></p>
  {#if danger}<p class={['note', danger === 'low' ? 'warn' : 'bad']}>{texts.sleepers[danger]}</p>{/if}
  {#if system.effect}
    <h3>{texts.effectTitle(texts.effects[system.effect.kind], system.effect.strength)} <Help about="wormholeEffect" /></h3>
    <ul class="wormhole-changes">
      {#each system.effect.changes as [stat, change] (stat)}<li><span>{texts.stats[stat]}</span><span class="num bright">{signed(change)}</span></li>{/each}
    </ul>
  {:else}
    <p class="dim small">{texts.noEffect}</p>
  {/if}
</div>
