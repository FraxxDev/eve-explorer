<script lang="ts">
  import type { StarSystem } from '../../lib/domain/graph.ts';
  import type { Detour } from '../../lib/domain/orbit.ts';
  import { hasPerch, setPerch } from '../../lib/state/perches.ts';
  import Help from '../../lib/ui/Help.svelte';

  interface Props {
    system: StarSystem;
    /** Sistema da cui arrivi, se la rotta passa di qui. */
    from?: StarSystem;
    /** Sistema oltre il gate da prendere. */
    to?: StarSystem;
    detour?: Detour<{ name: string }>;
  }
  const { system, from, to, detour }: Props = $props();
  /** Le bolle esistono solo in nullsec e nei wormhole. */
  const bubbles = $derived(system.band === 'null');
  /** Primo sistema nullsec: il punto fatto qui serve anche per tornare a casa. */
  const entering = $derived(bubbles && from && from.band !== 'null' ? from : undefined);
</script>

{#snippet perch(gate: StarSystem)}
  <label class="switch"><input type="checkbox" checked={hasPerch(system, gate)} onchange={(e) => setPerch(system, gate, e.currentTarget.checked)} /> Punto a 500 km salvato nel gioco</label>
{/snippet}

{#if entering}
  <div class={['note bubbles', { warn: !hasPerch(system, entering) }]}>
    <h3>Appena entrato, dal gate per {entering.name} <Help about="perch" /></h3>
    {#if hasPerch(system, entering)}
      <p>Al ritorno warpa prima al <b class="bright">tuo punto</b>, guarda chi c'è al gate, poi scendi a 0 e salta.</p>
    {:else}
      <ol>
        <li>Non muoverti subito: resti invisibile per circa un minuto. Guarda la local e se c'è una bolla.</li>
        <li>Se è libero, allontanati <b class="bright">oltre 500 km</b> dal gate, non in direzione degli altri gate.</li>
        <li>Salva il punto con Ctrl+B: ti servirà per rientrare da qui.</li>
      </ol>
    {/if}
    {@render perch(entering)}
  </div>
{/if}

{#if to && bubbles}
  {const saved = $derived(hasPerch(system, to))}
  <div class={['note bubbles', { warn: !saved }]}>
    <h3>Verso il gate per {to.name} <Help about="bubbles" /></h3>
    <ol>
      {#if saved}
        <li>Warpa al <b class="bright">tuo punto a 500 km</b> e guarda chi c'è al gate.</li>
      {:else if detour}
        <li>Non warpare dritto. Passa da <b class="bright">{detour.via.name}</b>: arrivi al gate di lato, a {Math.round(detour.angle)}° dalle linee tra i gate.</li>
      {:else}
        <li>Non warpare dritto. Qui nessun pianeta permette di arrivare di lato: passa da un tuo punto fuori linea.</li>
      {/if}
      {#if !saved && detour?.scannable}<li>Da lì punta lo scanner direzionale verso il gate: cerca «Mobile Warp Disruptor» e navi in attesa.</li>{/if}
      <li>Se è libero, warpa al gate a 0 e salta.</li>
    </ol>
    {#if to !== entering}{@render perch(to)}{/if}
  </div>
{:else if to?.band === 'null'}
  <div class="note bubbles">
    <h3>Verso il gate per {to.name} <Help about="bubbles" /></h3>
    <p>Qui le bolle non funzionano, di là sì: è l'ultimo sistema prima del nullsec. Dopo il salto controlla la griglia e fai il tuo punto a 500 km.</p>
  </div>
{/if}
