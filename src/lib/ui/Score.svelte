<script lang="ts">
  import { t } from '../i18n/index.ts';
  import { riskColor } from './format.ts';
  const { score, large = false }: { score: number; large?: boolean } = $props();
</script>

<span class={['score', { large }]} style:--c={riskColor(score)} title={t.ui.score}>{Math.round(score)}</span>

<style>
  .score { display: inline-grid; place-items: center; min-width: 30px; height: 18px; padding: 0 4px; font-weight: 600; font-size: 12px; color: var(--c); border: 1px solid var(--c); background: color-mix(in srgb, var(--c) 14%, transparent); }
  .large { min-width: 54px; height: 40px; font-size: 22px; }
</style>
