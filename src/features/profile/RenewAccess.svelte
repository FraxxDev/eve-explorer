<script lang="ts">
  /** Per chi si è collegato prima che l'app chiedesse permessi nuovi. */
  import { beginLogin } from '../../lib/auth/sso.ts';
  import { t } from '../../lib/i18n/index.ts';
  import { notify, notifyError } from '../../lib/state/notices.svelte.ts';
  import { pilot } from '../../lib/state/pilot.svelte.ts';
  import Icon from '../../lib/ui/Icon.svelte';

  const { missing } = $derived(pilot);

  async function copy() {
    await navigator.clipboard.writeText(missing.join(' '));
    notify(t.profile.login.copied(t.profile.login.list), 'good');
  }
  const login = () => beginLogin(pilot.session!.clientId).catch((e) => notifyError(e, t.profile.login.label));
</script>

{#if missing.length}
  <div class="note warn stack">
    <p>{t.profile.renew.why(missing.length)}</p>
    <ol class="guide">
      <li>{t.profile.renew.step1Before}<a href="https://developers.eveonline.com/applications" target="_blank" rel="noreferrer">{t.profile.login.portal}</a>{t.profile.renew.step1After}
        <details><summary>{t.profile.login.showScopes}</summary><ul>{#each missing as scope (scope)}<li><code>{scope}</code> <span class="dim">{t.profile.renew.uses[scope as keyof typeof t.profile.renew.uses] ?? ''}</span></li>{/each}</ul></details>
        <button class="btn" onclick={copy}><Icon name="copy" />{t.profile.login.copyAll}</button></li>
      <li>{t.profile.renew.step2}<br /><button class="btn primary" onclick={login}><Icon name="profile" />{t.profile.renew.again}</button></li>
    </ol>
    <p class="dim small">{t.profile.renew.optional}</p>
  </div>
{/if}
