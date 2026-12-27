<script lang="ts">
  /** Cosa resta fuori dal confronto e perché. */
  import { t } from '../../lib/i18n/index.ts';
  import type { ParsedCargo, SkipReason } from '../../lib/domain/market.ts';

  const { parsed }: { parsed: ParsedCargo } = $props();
  const REASONS: Record<SkipReason, string> = t.sell.leftOut.reasons;
  const groups = $derived((Object.keys(REASONS) as SkipReason[]).map((reason) => ({ reason, names: parsed.skipped[reason] })).filter((g) => g.names.length));
  const total = $derived(groups.reduce((sum, g) => sum + g.names.length, 0));
</script>

{#if total}
  <details class="note warn left-out">
    <summary>{t.sell.leftOut.summary(total, parsed.lines.length > 0)}</summary>
    {#each groups as g (g.reason)}
      <p class="dim small">{REASONS[g.reason]}:</p>
      <ul>{#each g.names as name (name)}<li>{name}</li>{/each}</ul>
    {/each}
  </details>
{/if}
{#if parsed.assembled.length}
  <details class="note left-out">
    <summary>{t.sell.leftOut.repackage(parsed.assembled.length)}</summary>
    <p class="dim small">{t.sell.leftOut.repackageHow}</p>
    <ul>{#each parsed.assembled as name (name)}<li>{name}</li>{/each}</ul>
  </details>
{/if}
