<script lang="ts">
  /** Triangolo giallo accanto a un comando nuovo: sparisce solo passandoci sopra. Elenco in news.ts. */
  import { t } from '../lib/i18n/index.ts';
  import { settings } from '../lib/state/settings.svelte.ts';
  import type { Mark } from './news.ts';

  const { id }: { id: Mark } = $props();
  const dismiss = () => (settings.marksSeen = [...settings.marksSeen, id]);
</script>

{#if !settings.marksSeen.includes(id)}
  <span class="new-mark" role="img" aria-label={t.app.newFeature} onpointerenter={dismiss}><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 1l5 10H1z" /></svg></span>
{/if}
