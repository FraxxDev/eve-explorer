<script lang="ts">
  import './guide.css';
  import Drawing from './Drawing.svelte';
  import { CHAPTERS, SOURCES } from './nullsec.ts';
</script>

{#snippet rich(text: string)}{#each text.split('**') as part, i (i)}{#if i % 2}<b class="bright">{part}</b>{:else}{part}{/if}{/each}{/snippet}

<div class="page study-page">
  <div class="study">
    <h1>Esplorare in nullsec <span class="dim">e tornare a casa</span></h1>
    {#each CHAPTERS as c, i (c.title)}
      <section class="panel">
        <header><span class="chapter">{i + 1}</span><h2 class="grow">{c.title}</h2></header>
        <div class={['body lesson', { drawn: c.drawing }]}>
          <div class="stack">
            <p>{c.intro}</p>
            <ol>{#each c.steps as step (step)}<li>{@render rich(step)}</li>{/each}</ol>
          </div>
          {#if c.drawing}<Drawing name={c.drawing} />{/if}
          {#if c.note}<p class="note warn">{c.note}</p>{/if}
        </div>
      </section>
    {/each}
    <p class="dim small">Fonti: {#each SOURCES as [name, url], i (url)}{i ? ', ' : ''}<a href={url} target="_blank" rel="noreferrer">{name}</a>{/each}. Dove non c'è un autore la fonte è EVE University. Salti e gate visibili sono calcolati sulla mappa di CCP.</p>
  </div>
</div>
