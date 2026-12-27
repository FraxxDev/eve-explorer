<script lang="ts">
  import { t } from '../../lib/i18n/index.ts';

  const { name }: { name: 'safe' | 'bubble' } = $props();
</script>

{#snippet gate(x: number, y: number, label: string, below = false)}
  <path class="gate" d="M{x} {y - 8}l8 8l-8 8l-8 -8z" />
  <text {x} y={below ? y + 24 : y - 15}>{label}</text>
{/snippet}

{#if name === 'safe'}
  <svg class="drawing" viewBox="0 0 320 190" role="img" aria-label={t.guide.drawing.safeAlt}>
    <path class="line" d="M52 140L280 50" />
    {@render gate(52, 140, t.guide.drawing.arrivalGate, true)}
    <circle class="planet" cx="280" cy="50" r="9" /><text x="280" y="30">{t.guide.drawing.planet}</text>
    <circle class="point" cx="166" cy="95" r="8" /><path class="point" d="M162 95h8M166 91v8" />
    <text class="strong" x="150" y="76">{t.guide.drawing.safeSpot}</text><text x="222" y="124">{t.guide.drawing.midWarp}</text>
  </svg>
{:else}
  <svg class="drawing" viewBox="0 0 320 190" role="img" aria-label={t.guide.drawing.bubbleAlt}>
    <circle class="bubble" cx="172" cy="120" r="19" /><circle class="bubble" cx="268" cy="120" r="19" />
    <path class="line bad" d="M34 120H300" />
    <path class="line good" d="M176 34L217 110" />
    {@render gate(34, 120, t.guide.drawing.otherGate, true)}
    {@render gate(220, 120, t.guide.drawing.gate, true)}
    <circle class="planet" cx="172" cy="27" r="9" /><text x="150" y="31" text-anchor="end" class="side">{t.guide.drawing.planet}</text>
    <text x="172" y="160">{t.guide.drawing.bubbleBefore}</text><text x="272" y="160">{t.guide.drawing.bubbleAfter}</text>
    <text x="220" y="182">{t.guide.drawing.withinRange}</text>
  </svg>
{/if}
