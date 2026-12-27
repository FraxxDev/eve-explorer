<script lang="ts">
  const { name }: { name: 'safe' | 'bubble' } = $props();
</script>

{#snippet gate(x: number, y: number, label: string, below = false)}
  <path class="gate" d="M{x} {y - 8}l8 8l-8 8l-8 -8z" />
  <text {x} y={below ? y + 24 : y - 15}>{label}</text>
{/snippet}

{#if name === 'safe'}
  <svg class="drawing" viewBox="0 0 320 190" role="img" aria-label="Il safe spot si salva a metà del warp tra il gate e un pianeta">
    <path class="line" d="M52 140L280 50" />
    {@render gate(52, 140, 'Gate di arrivo', true)}
    <circle class="planet" cx="280" cy="50" r="9" /><text x="280" y="30">Pianeta</text>
    <circle class="point" cx="166" cy="95" r="8" /><path class="point" d="M162 95h8M166 91v8" />
    <text class="strong" x="150" y="76">Safe spot</text><text x="222" y="124">Ctrl+B a metà warp</text>
  </svg>
{:else}
  <svg class="drawing" viewBox="0 0 320 190" role="img" aria-label="Le bolle stanno sulla linea tra i due gate, chi arriva da un pianeta le evita">
    <circle class="bubble" cx="172" cy="120" r="19" /><circle class="bubble" cx="268" cy="120" r="19" />
    <path class="line bad" d="M34 120H300" />
    <path class="line good" d="M176 34L217 110" />
    {@render gate(34, 120, 'Altro gate', true)}
    {@render gate(220, 120, 'Gate', true)}
    <circle class="planet" cx="172" cy="27" r="9" /><text x="150" y="31" text-anchor="end" class="side">Pianeta</text>
    <text x="172" y="160">bolla prima</text><text x="272" y="160">bolla dopo</text>
    <text x="220" y="182">entro 500 km dal gate</text>
  </svg>
{/if}
