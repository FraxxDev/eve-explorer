<script lang="ts">
  import { beginLogin, SCOPES } from '../../lib/auth/sso.ts';
  import { CALLBACK_URL } from '../../lib/config.ts';
  import { notify, notifyError } from '../../lib/state/notices.svelte.ts';
  import { settings } from '../../lib/state/settings.svelte.ts';
  import Icon from '../../lib/ui/Icon.svelte';

  const valid = $derived(/^[0-9a-f]{32}$/i.test(settings.clientId.trim()));
  const wrongAddress = !CALLBACK_URL.startsWith(location.origin);

  async function copy(text: string, what: string) {
    await navigator.clipboard.writeText(text);
    notify(`${what} copiato`, 'good');
  }

  const login = () => beginLogin(settings.clientId.trim()).catch((e) => notifyError(e, 'Login'));
</script>

<section class="panel">
  <header><h2>Collega il tuo personaggio</h2></header>
  <div class="body stack">
    <p>Si fa una volta sola, in circa 5 passaggi. Serve per usare la tua posizione, mandare la rotta nel gioco, leggere skill, fit e stiva. La password la scrivi solo sul sito CCP.</p>
    {#if wrongAddress}<p class="note warn">Per il login apri l'app da <a href={CALLBACK_URL}>{CALLBACK_URL}</a>.</p>{/if}
    <ol class="guide">
      <li>Apri il <a href="https://developers.eveonline.com/applications" target="_blank" rel="noreferrer">portale sviluppatori CCP</a>, accedi con il tuo account EVE e crea una nuova applicazione.</li>
      <li>Nome e descrizione sono liberi, per esempio "Il mio Explorer".</li>
      <li>Come <b>Callback URL</b> incolla esattamente questo indirizzo:
        <div class="row copy"><code class="grow">{CALLBACK_URL}</code><button class="btn" onclick={() => copy(CALLBACK_URL, 'Indirizzo')}><Icon name="copy" />Copia</button></div>
      </li>
      <li>Tra gli <b>scope</b> (i permessi) aggiungi questi {SCOPES.length}:
        <details><summary>Mostra i permessi</summary><ul>{#each SCOPES as scope (scope)}<li><button class="scope" title="Copia" onclick={() => copy(scope, 'Permesso')}>{scope}</button></li>{/each}</ul></details>
        <button class="btn" onclick={() => copy(SCOPES.join(' '), 'Elenco')}><Icon name="copy" />Copia tutti</button>
      </li>
      <li>Salva, poi copia il <b>Client ID</b> qui sotto. La "Secret Key" non serve: non darla a nessuno.
        <input class="input" bind:value={settings.clientId} placeholder="32 caratteri, es. 4f1c…" aria-label="Client ID" autocomplete="off" spellcheck="false" />
      </li>
    </ol>
    {#if settings.clientId && !valid}<p class="note warn">Il Client ID ha 32 caratteri tra numeri e lettere a-f. Controlla di non aver copiato la Secret Key.</p>{/if}
    <button class="btn primary" disabled={!valid} onclick={login}><Icon name="profile" />Accedi con EVE Online</button>
  </div>
</section>
