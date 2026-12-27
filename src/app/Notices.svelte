<script lang="ts">
  import { dismiss, notices } from '../lib/state/notices.svelte.ts';
</script>

<div class="notices" role="status" aria-live="polite">
  {#each notices as notice (notice.id)}
    <button class="notice {notice.kind}" onclick={() => dismiss(notice.id)} title="Chiudi">{notice.text}</button>
  {/each}
</div>
