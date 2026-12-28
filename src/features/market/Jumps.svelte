<script lang="ts">
  /** Distanza di un luogo di vendita dalla partenza scelta nel Mercato. */
  import { t } from '../../lib/i18n/index.ts';
  import { origin } from './origin.svelte.ts';

  const { system }: { system: number } = $props();
  const far = $derived(origin.to(system));
</script>

{#if far}<span class="jumps dim small" title={t.market.jumpsFrom(origin.system!.name)}>{far.jumps ? t.market.buy.jumps(far.jumps) : t.market.buy.here}{#if far.high !== undefined}<span class="dot">{' · '}</span><span>{t.market.viaHigh(far.high)}</span>{/if}</span>{/if}
