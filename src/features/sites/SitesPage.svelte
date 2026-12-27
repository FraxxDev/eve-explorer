<script lang="ts">
  import Dock from '../../lib/ui/Dock.svelte';
  import Help from '../../lib/ui/Help.svelte';
  import './sites.css';
  import { t } from '../../lib/i18n/index.ts';
  import { parseSignatures, type Verdict } from '../../lib/domain/sites.ts';
  import { REFERENCE, TIPS, WORDS } from './reference.ts';

  const LABELS: Record<Verdict, string> = t.sites.verdicts;
  let text = $state('');
  const signatures = $derived(parseSignatures(text));
</script>

{#snippet finder()}
  <section class="panel">
    <header><h2>{t.sites.finderTitle} <Help about="siteKinds" /></h2></header>
    <div class="body stack">
      <p class="dim">{t.sites.finderHint}</p>
      <textarea class="input" bind:value={text} placeholder="Ruined Sansha Crystal Quarry" aria-label={t.sites.finderLabel} spellcheck="false"></textarea>
      {#each signatures as s, i (i)}
        <article class="site {s.info?.verdict ?? 'pending'}">
          <div class="row"><b class="bright grow">{s.id} {s.name || s.group || t.sites.signature}</b><span class="verdict">{s.info ? LABELS[s.info.verdict] : t.sites.toScan}</span></div>
          <p>{#if s.info}{s.info.title}. {s.info.advice}{:else}{t.sites.keepScanning}{/if}</p>
        </article>
      {/each}
    </div>
  </section>
{/snippet}

{#snippet names()}
  <section class="panel names">
    <header><h2>{t.sites.namesTitle}</h2></header>
    <div class="body flush">
      <table class="table"><thead><tr><th>{t.sites.columns.name}</th><th>{t.sites.columns.where}</th><th>{t.sites.columns.what}</th></tr></thead><tbody>
        {#each REFERENCE as r (r.name)}<tr class="site-row {r.verdict}"><td class="bright">{r.name}</td><td class="dim">{r.where}</td><td><span class="verdict">{LABELS[r.verdict]}</span> {r.why}</td></tr>{/each}
      </tbody></table>
      <h3 class="part">{t.sites.tipsTitle}</h3>
      <ol class="tips">{#each TIPS as tip (tip)}<li>{tip}</li>{/each}</ol>
      <h3 class="part">{t.sites.wordsTitle}</h3>
      <dl class="words">{#each WORDS as [word, meaning] (word)}<div><dt>{word}</dt><dd>{meaning}</dd></div>{/each}</dl>
    </div>
  </section>
{/snippet}

<Dock page="sites" columns={[{ grow: 2, panels: [{ id: 'finder' }] }, { grow: 3, panels: [{ id: 'names' }] }]} panels={[
  { id: 'finder', title: t.sites.finderTitle, view: finder },
  { id: 'names', title: t.sites.namesTitle, view: names },
]} />
