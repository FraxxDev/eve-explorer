<script lang="ts">
  import Help from '../../lib/ui/Help.svelte';
  import type { StarSystem } from '../../lib/domain/graph.ts';
  import { intel } from '../../lib/state/intel.svelte.ts';

  const { system, compact = false }: { system: StarSystem; compact?: boolean } = $props();

  function change(event: Event & { currentTarget: HTMLInputElement }) {
    const value = event.currentTarget.value;
    intel.setPilots(system.id, value === '' ? undefined : Math.max(0, Math.round(Number(value))));
  }
</script>

<label class="pilots" title={compact ? 'Piloti visti sulla mappa in gioco (30 min)' : undefined}>
  {#if !compact}<span class="grow">Piloti visti sulla mappa in gioco <span class="dim small">(30 min)</span> <Help about="pilots" /></span>{/if}
  <input class="input" type="number" min="0" max="999" placeholder="–" value={intel.pilots[system.id] ?? ''} onchange={change} onclick={(e) => e.stopPropagation()} aria-label="Piloti in {system.name} negli ultimi 30 minuti" />
</label>
