<script lang="ts">
  import { beginLogin, SCOPES } from '../../lib/auth/sso.ts';
  import { CALLBACK_URL } from '../../lib/config.ts';
  import { notify, notifyError } from '../../lib/state/notices.svelte.ts';
  import { settings } from '../../lib/state/settings.svelte.ts';
  import Icon from '../../lib/ui/Icon.svelte';
  import { t } from '../../lib/i18n/index.ts';

  const valid = $derived(/^[0-9a-f]{32}$/i.test(settings.clientId.trim()));
  const wrongAddress = !CALLBACK_URL.startsWith(location.origin);

  async function copy(text: string, what: string) {
    await navigator.clipboard.writeText(text);
    notify(t.profile.login.copied(what), 'good');
  }

  const login = () => beginLogin(settings.clientId.trim()).catch((e) => notifyError(e, t.profile.login.label));
</script>

<section class="panel">
  <header><h2>{t.profile.login.title}</h2></header>
  <div class="body stack">
    <p>{t.profile.login.intro}</p>
    {#if wrongAddress}<p class="note warn">{t.profile.login.openFrom}<a href={CALLBACK_URL}>{CALLBACK_URL}</a>.</p>{/if}
    <ol class="guide">
      <li>{t.profile.login.step1Before}<a href="https://developers.eveonline.com/applications" target="_blank" rel="noreferrer">{t.profile.login.portal}</a>{t.profile.login.step1After}</li>
      <li>{t.profile.login.step2}</li>
      <li>{t.profile.login.step3Before}<b>Callback URL</b>{t.profile.login.step3After}
        <div class="row copy"><code class="grow">{CALLBACK_URL}</code><button class="btn" onclick={() => copy(CALLBACK_URL, t.profile.login.address)}><Icon name="copy" />{t.profile.login.copy}</button></div>
      </li>
      <li>{t.profile.login.step4Before}<b>scope</b>{t.profile.login.step4After(SCOPES.length)}
        <details><summary>{t.profile.login.showScopes}</summary><ul>{#each SCOPES as scope (scope)}<li><button class="scope" title={t.profile.login.copy} onclick={() => copy(scope, t.profile.login.scope)}>{scope}</button></li>{/each}</ul></details>
        <button class="btn" onclick={() => copy(SCOPES.join(' '), t.profile.login.list)}><Icon name="copy" />{t.profile.login.copyAll}</button>
      </li>
      <li>{t.profile.login.step5Before}<b>Client ID</b>{t.profile.login.step5After}
        <input class="input" bind:value={settings.clientId} placeholder={t.profile.login.placeholder} aria-label="Client ID" autocomplete="off" spellcheck="false" />
      </li>
    </ol>
    {#if settings.clientId && !valid}<p class="note warn">{t.profile.login.invalid}</p>{/if}
    <button class="btn primary" disabled={!valid} onclick={login}><Icon name="profile" />{t.profile.login.signIn}</button>
  </div>
</section>
