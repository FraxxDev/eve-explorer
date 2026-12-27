<script lang="ts">
  import type { StarSystem } from '../../lib/domain/graph.ts';
  import { intel } from '../../lib/state/intel.svelte.ts';

  const { system, compact = false }: { system: StarSystem; compact?: boolean } = $props();
  const HELP = 'Nel gioco: mappa stellare, colore "Average Pilots in Space (last 30min)", passa sul sistema e copia qui il numero';

  function change(event: Event & { currentTarget: HTMLInputElement }) {
    const value = event.currentTarget.value;
    intel.setPilots(system.id, value === '' ? undefined : Math.max(0, Math.round(Number(value))));
  }
</script>

<label class="pilots" title={HELP}>
  {#if !compact}<span class="grow">Piloti visti sulla mappa in gioco <span class="dim small">(30 min)</span></span>{/if}
  <input class="input" type="number" min="0" max="999" placeholder="–" value={intel.pilots[system.id] ?? ''} onchange={change} onclick={(e) => e.stopPropagation()} aria-label="Piloti in {system.name} negli ultimi 30 minuti" />
</label>
