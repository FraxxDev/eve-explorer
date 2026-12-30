<script lang="ts">
  import { t } from '../lib/i18n/index.ts';
  import { dismiss, notices } from '../lib/state/notices.svelte.ts';
  import { play } from '../lib/ui/sound.ts';

  let latest = 0;
  $effect(() => {
    const notice = notices.at(-1);
    if (!notice || notice.id <= latest) return;
    latest = notice.id;
    play(notice.alarm ?? (notice.kind === 'warn' || notice.kind === 'bad' ? 'warn' : 'done'));
  });
</script>

<div class="notices" role="status" aria-live="polite">
  {#each notices as notice (notice.id)}
    <button class="notice {notice.kind}" onclick={() => dismiss(notice.id)} title={t.app.close}>{notice.text}</button>
  {/each}
</div>
