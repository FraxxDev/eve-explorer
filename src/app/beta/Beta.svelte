<script lang="ts">
  /**
   * Tutto ciò che dice che l'app è in beta: la scritta nell'angolo e l'avviso a ogni apertura.
   * Uscita dalla beta: cancella questa cartella; in App.svelte e Overlay.svelte le due righe che la usano
   * (import e `<Beta` / `<BetaMark`); in src/lib/i18n i due file beta.ts e `beta` nei due index.ts.
   */
  import './beta.css';
  import { fade } from 'svelte/transition';
  import { t } from '../../lib/i18n/index.ts';
  import Icon from '../../lib/ui/Icon.svelte';
  import BetaMark from './BetaMark.svelte';

  /** L'avviso aspetta che il benvenuto sia finito. */
  const { ready }: { ready: boolean } = $props();
  let open = $state(true);
</script>

<BetaMark />
{#if ready && open}
  <div class="beta-backdrop" transition:fade={{ duration: 150 }}>
    <div class="panel beta-notice" role="dialog" aria-modal="true" aria-labelledby="beta-title">
      <header><Icon name="warn" /><h2 id="beta-title" class="grow">{t.beta.title}</h2></header>
      <div class="body stack">
        {#each t.beta.text as line (line)}<p>{line}</p>{/each}
      </div>
      <footer><button class="btn primary" onclick={() => (open = false)}>{t.beta.ok}</button></footer>
    </div>
  </div>
{/if}
