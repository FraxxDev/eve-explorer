<script lang="ts">
  import { fade } from 'svelte/transition';
  import { language, locale, t } from '../lib/i18n/index.ts';
  import { settings } from '../lib/state/settings.svelte.ts';
  import Icon from '../lib/ui/Icon.svelte';
  import { NEWS, unseen } from './news.ts';

  const news = $derived(unseen(NEWS, settings.newsSeen));
  const day = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const close = () => (settings.newsSeen = NEWS[0].id);
</script>

{#if news.length}
  <div class="panel news" role="dialog" aria-label={t.app.newsLabel} in:fade={{ duration: 150 }}>
    <header><h2 class="grow">{t.app.news}{#if news.length > 1}{' '}<span class="dim small">{t.app.missedUpdates(news.length)}</span>{/if}</h2><button class="btn icon quiet" aria-label={t.app.closeNews} onclick={close}><Icon name="close" /></button></header>
    <div class="body stack">
      {#each news as { id, date, items } (id)}
        <p class="dim small">{day.format(new Date(date))}</p>
        <ul>{#each items[language] as { title, text } (title)}<li><b class="bright">{title}</b>{text}</li>{/each}</ul>
      {/each}
    </div>
    <footer><button class="btn primary" onclick={close}>{t.app.gotIt}</button></footer>
  </div>
{/if}
