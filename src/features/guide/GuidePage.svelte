<script lang="ts">
  import './guide.css';
  import Drawing from './Drawing.svelte';
  import { CHAPTERS, SOURCES } from './nullsec.ts';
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
    <p class="dim small">{t.guide.sourcesLabel}: {#each SOURCES as [name, url], i (url)}{i ? ', ' : ''}<a href={url} target="_blank" rel="noreferrer">{name}</a>{/each}. {t.guide.sourcesNote}</p>
  </div>
</div>
