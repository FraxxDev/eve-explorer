<script lang="ts">
  import { t } from '../../lib/i18n/index.ts';
  import Rich from '../../lib/ui/Rich.svelte';
  import type { StarSystem } from '../../lib/domain/graph.ts';
  import { DSCAN_AU } from '../../lib/domain/orbit.ts';
  import { hasPerch, setPerch } from '../../lib/state/perches.ts';
  import { dec } from '../../lib/ui/format.ts';
  import Help from '../../lib/ui/Help.svelte';

  interface Props {
    system: StarSystem;
    /** Sistema da cui arrivi, se la rotta passa di qui. */
    from?: StarSystem;
    /** Sistema oltre il gate da prendere. */
    to?: StarSystem;
    /** Distanza in AU tra il gate di arrivo e quello da prendere. */
    distance?: number;
    /** Pianeta da cui lo scanner vede il gate da prendere. */
    lookout?: { name: string };
  }
  const { system, from, to, distance, lookout }: Props = $props();
  /** Le bolle esistono solo in nullsec e nei wormhole. */
  const bubbles = $derived(system.band === 'null');
  /** Primo sistema nullsec: i punti fatti qui servono per tornare a casa. */
  const entering = $derived(from && from.band !== 'null' ? from : undefined);
  const leaving = $derived(to && to.band !== 'null' ? to : undefined);
  const prepared = $derived(leaving && hasPerch(system, leaving));
</script>

{#if bubbles ? from || to : to?.band === 'null'}
  <div class="note bubbles">
    {#if !bubbles}
      <p>{t.explore.bubbles.lastBeforeNull}</p>
    {:else}
      {#if entering}
        <h3>{t.explore.bubbles.firstNull} <Help about="perch" /></h3>
        <p>{t.explore.bubbles.preparePoints}</p>
        <label class="switch"><input type="checkbox" checked={hasPerch(system, entering)} onchange={(e) => setPerch(system, entering, e.currentTarget.checked)} /> {t.explore.bubbles.pointsSaved}</label>
      {/if}
      {#if to}
        <h3>{t.explore.bubbles.gateTo(to.name)} <Help about="bubbles" /></h3>
        {#if prepared}
          <p>{t.explore.bubbles.checkFromPoint}</p>
        {:else if distance !== undefined && distance <= DSCAN_AU}
          <p><Rich text={t.explore.bubbles.alreadyVisible(dec(distance))} /></p>
        {:else}
          <p>{distance === undefined ? '' : t.explore.bubbles.outOfRange(dec(distance))}{#if lookout}<Rich text={t.explore.bubbles.seeFrom(lookout.name.split(',')[0])} />{:else}{t.explore.bubbles.noPlanet}{leaving ? t.explore.bubbles.noPlanetLeaving : ''}.{/if}</p>
        {/if}
      {/if}
    {/if}
    <a href="#/guide">{t.explore.bubbles.guide}</a>
  </div>
{/if}
