<script lang="ts">
  import { t } from '../lib/i18n/index.ts';
  import { dismiss, notices } from '../lib/state/notices.svelte.ts';
</script>

<div class="notices" role="status" aria-live="polite">
  {#each notices as notice (notice.id)}
    <button class="notice {notice.kind}" onclick={() => dismiss(notice.id)} title={t.app.close}>{notice.text}</button>
  {/each}
</div>
