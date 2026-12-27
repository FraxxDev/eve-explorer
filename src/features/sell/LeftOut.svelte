<script lang="ts">
  /** Cosa resta fuori dal confronto e perché. */
  import type { ParsedCargo, SkipReason } from '../../lib/domain/market.ts';

  const { parsed }: { parsed: ParsedCargo } = $props();
  const REASONS: Record<SkipReason, string> = {
    offmarket: 'Il gioco non li vende sul mercato',
    ship: 'Navi con un nome dato da te: riconfezionale (Repackage) e copia di nuovo, oppure scrivi qui il modello',
    blueprint: 'Copie di progetti o progetti già usati: si vendono solo con un contratto',
    unknown: 'Nome non trovato: serve quello inglese, scritto per intero',
  };
  const groups = $derived((Object.keys(REASONS) as SkipReason[]).map((reason) => ({ reason, names: parsed.skipped[reason] })).filter((g) => g.names.length));
  const total = $derived(groups.reduce((sum, g) => sum + g.names.length, 0));
</script>

{#if total}
  <details class="note warn left-out">
    <summary>{total === 1 ? '1 oggetto resta fuori' : `${total} oggetti restano fuori`} dal confronto{parsed.lines.length ? ', gli altri sono contati' : ''}</summary>
    {#each groups as g (g.reason)}
      <p class="dim small">{REASONS[g.reason]}:</p>
      <ul>{#each g.names as name (name)}<li>{name}</li>{/each}</ul>
    {/each}
  </details>
{/if}
{#if parsed.assembled.length}
  <details class="note left-out">
    <summary>{parsed.assembled.length === 1 ? '1 oggetto va riconfezionato' : `${parsed.assembled.length} oggetti vanno riconfezionati`} prima di venderli</summary>
    <p class="dim small">Sono montati o usati. In stazione: tasto destro, Repackage. Una nave perde i rig.</p>
    <ul>{#each parsed.assembled as name (name)}<li>{name}</li>{/each}</ul>
  </details>
{/if}
