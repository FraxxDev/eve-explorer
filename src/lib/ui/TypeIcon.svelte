<script lang="ts">
  import { IMAGES } from '../config.ts';
  const { id, name, size = 32, kind = 'icon' }: { id: number; name: string; size?: number; kind?: 'icon' | 'render' } = $props();
  const source = $derived(`${IMAGES}/types/${id}/${kind}?size=${kind === 'render' ? 512 : 64}`);
  let failed = $state('');
</script>

{#if failed === source}
  <span class="fallback" style:width="{size}px" style:height="{size}px">{name.slice(0, 2)}</span>
{:else}
  <img src={source} alt="" loading="lazy" width={size} height={size} draggable="false" onerror={() => (failed = source)} />
{/if}

<style>
  img { display: block; flex: none; }
  .fallback { display: grid; place-items: center; flex: none; background: var(--row-hover); color: var(--text-dim); font-size: 11px; }
</style>
