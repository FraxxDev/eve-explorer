<script lang="ts">
  import Dock from '../../lib/ui/Dock.svelte';
  import Help from '../../lib/ui/Help.svelte';
  import './sites.css';
  import { parseSignatures, type Verdict } from '../../lib/domain/sites.ts';
  import { REFERENCE, TIPS, WORDS } from './reference.ts';

  const LABELS: Record<Verdict, string> = { go: 'Vai', care: 'Attenzione', avoid: 'Evita', unknown: 'Dubbio' };
  let text = $state('');
  const signatures = $derived(parseSignatures(text));
</script>

{#snippet finder()}
  <section class="panel">
    <header><h2>Riconosci un sito <Help about="siteKinds" /></h2></header>
    <div class="body stack">
      <p class="dim">Scrivi il nome del sito, oppure copia le righe dalla finestra Probe Scanner (Ctrl+A, Ctrl+C) e incollale.</p>
      <textarea class="input" bind:value={text} placeholder="Ruined Sansha Crystal Quarry" aria-label="Nomi dei siti" spellcheck="false"></textarea>
      {#each signatures as s, i (i)}
        <article class="site {s.info?.verdict ?? 'pending'}">
          <div class="row"><b class="bright grow">{s.id} {s.name || s.group || 'Firma'}</b><span class="verdict">{s.info ? LABELS[s.info.verdict] : 'Da scansionare'}</span></div>
          <p>{#if s.info}{s.info.title}. {s.info.advice}{:else}Continua la scansione per scoprire che sito è.{/if}</p>
        </article>
      {/each}
    </div>
  </section>
{/snippet}

{#snippet names()}
  <section class="panel names">
    <header><h2>Guida rapida ai nomi</h2></header>
    <div class="body flush">
      <table class="table"><thead><tr><th>Il nome contiene</th><th>Dove</th><th>Cosa fare</th></tr></thead><tbody>
        {#each REFERENCE as r (r.name)}<tr class="site-row {r.verdict}"><td class="bright">{r.name}</td><td class="dim">{r.where}</td><td><span class="verdict">{LABELS[r.verdict]}</span> {r.why}</td></tr>{/each}
      </tbody></table>
      <h3 class="part">Consigli</h3>
      <ol class="tips">{#each TIPS as tip (tip)}<li>{tip}</li>{/each}</ol>
      <h3 class="part">Parole del gioco</h3>
      <dl class="words">{#each WORDS as [word, meaning] (word)}<div><dt>{word}</dt><dd>{meaning}</dd></div>{/each}</dl>
    </div>
  </section>
{/snippet}

<Dock page="sites" columns={[{ grow: 2, panels: [{ id: 'finder' }] }, { grow: 3, panels: [{ id: 'names' }] }]} panels={[
  { id: 'finder', title: 'Riconosci un sito', view: finder },
  { id: 'names', title: 'Guida rapida ai nomi', view: names },
]} />
