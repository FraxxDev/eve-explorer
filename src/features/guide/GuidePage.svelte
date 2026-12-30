<script lang="ts">
  import './guide.css';
  import Drawing from './Drawing.svelte';
  import { CHAPTERS, SOURCES } from './nullsec.ts';
  import { AUTHORIZED_APPS, LINKS } from './links.ts';
  import Rich from '../../lib/ui/Rich.svelte';
  import { t } from '../../lib/i18n/index.ts';
</script>

<div class="page study-page">
  <div class="study">
    <h1>{t.guide.title} <span class="dim">{t.guide.subtitle}</span></h1>
    {#each CHAPTERS as c, i (c.title)}
      <section class="panel">
        <header><span class="chapter">{i + 1}</span><h2 class="grow">{c.title}</h2></header>
        <div class={['body lesson', { drawn: c.drawing }]}>
          <div class="stack">
            <p>{c.intro}</p>
            <ol>{#each c.steps as step (step)}<li><Rich text={step} /></li>{/each}</ol>
          </div>
          {#if c.drawing}<Drawing name={c.drawing} />{/if}
          {#if c.note}<p class="note warn">{c.note}</p>{/if}
        </div>
      </section>
    {/each}
    <section class="panel">
      <header><h2 class="grow">{t.guide.links.title}</h2></header>
      <div class="body lesson">
        <p>{t.guide.links.intro}</p>
        <dl class="links">{#each LINKS as l (l.url)}<div><dt><a href={l.url} target="_blank" rel="noreferrer">{l.name}</a></dt><dd>{l.about}</dd></div>{/each}</dl>
        <p class="note warn"><Rich text={t.guide.links.warning} /> <a href={AUTHORIZED_APPS} target="_blank" rel="noreferrer">{t.guide.links.revoke}</a></p>
      </div>
    </section>
    <p class="dim small">{t.guide.sourcesLabel}: {#each SOURCES as [name, url], i (url)}{i ? ', ' : ''}<a href={url} target="_blank" rel="noreferrer">{name}</a>{/each}. {t.guide.sourcesNote}</p>
  </div>
</div>
