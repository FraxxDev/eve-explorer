<script lang="ts">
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
      <p>Ultimo sistema prima del nullsec: di là le bolle funzionano.</p>
    {:else}
      {#if entering}
        <h3>Primo sistema nullsec <Help about="perch" /></h3>
        <p>Prepara qui i due punti per il ritorno: uno a 500 km dal gate, uno entro 14 AU.</p>
        <label class="switch"><input type="checkbox" checked={hasPerch(system, entering)} onchange={(e) => setPerch(system, entering, e.currentTarget.checked)} /> Punti di uscita salvati nel gioco</label>
      {/if}
      {#if to}
        <h3>Gate per {to.name} <Help about="bubbles" /></h3>
        {#if prepared}
          <p>Controllalo dal tuo punto entro 14 AU. Se vedi qualcosa, passa a quello a 500 km.</p>
        {:else if distance !== undefined && distance <= DSCAN_AU}
          <p>A {dec(distance)} AU: lo scanner lo vede <b class="bright">già da dove arrivi</b>.</p>
        {:else}
          <p>{distance === undefined ? '' : `A ${dec(distance)} AU, fuori dalla portata dello scanner. `}{#if lookout}Lo vedi da <b class="bright">{lookout.name.split(',')[0]}</b>.{:else}Nessun pianeta è abbastanza vicino per controllarlo{leaving ? ': senza un tuo punto ci arrivi alla cieca. Se in local c\'è qualcuno, valuta un\'altra uscita' : ''}.{/if}</p>
        {/if}
      {/if}
    {/if}
    <a href="#/guide">Come si fa: guida al nullsec</a>
  </div>
{/if}
