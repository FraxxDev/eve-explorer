<script lang="ts">
  import { t } from '../../lib/i18n/index.ts';
  import Rich from '../../lib/ui/Rich.svelte';
  import { settings } from '../../lib/state/settings.svelte.ts';
  import { isk } from '../../lib/ui/format.ts';
  import type { Comparison } from './find-buyers.ts';

  const { result }: { result: Comparison } = $props();
  const best = $derived(result.buyers[0]);
  const extra = $derived(result.rejected ? result.rejected.net - best.net : 0);
  const jumps = $derived(result.rejected ? result.rejected.jumps - best.jumps : 0);
</script>

<!-- Senza questa riga, con il cursore su "fino a 3 mercati" l'elenco può restare identico senza un motivo visibile. -->
{#if settings.saleStops > 1 && best && !result.divided}
  <p class="note split">
    <Rich text={t.sell.split.notWorth} />
    {#if result.rejected && extra > 0}{t.sell.split.better(result.rejected.stops.map((s) => s.name).join(' → '), isk(extra), best.stops[0].name, jumps)}
    {:else}{t.sell.split.noGain}{/if}
  </p>
{/if}
