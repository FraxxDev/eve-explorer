<script lang="ts">
  /** Testo in cui `**…**` evidenzia. */
  const { text }: { text: string } = $props();
</script>

{#each text.split('**') as part, i (i)}{#if i % 2}<b class="bright">{part}</b>{:else}{part}{/if}{/each}
