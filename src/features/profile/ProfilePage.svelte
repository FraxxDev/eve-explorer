<script lang="ts">
  import './profile.css';
  import { APP_VERSION } from '../../lib/config.ts';
  import { pilot } from '../../lib/state/pilot.svelte.ts';
  import Dock from '../../lib/ui/Dock.svelte';
  import CharacterPanel from './CharacterPanel.svelte';
  import DataPanel from './DataPanel.svelte';
  import LoginGuide from './LoginGuide.svelte';
  import PrivacyPanel from './PrivacyPanel.svelte';
  import { t } from '../../lib/i18n/index.ts';
</script>

{#snippet account()}{#if pilot.session}<CharacterPanel />{:else}<LoginGuide />{/if}{/snippet}
{#snippet data()}<DataPanel />{/snippet}
{#snippet privacy()}<PrivacyPanel />{/snippet}

<div class="profile-page">
  <Dock page="profile" columns={[{ grow: 3, panels: [{ id: 'account' }] }, { grow: 2, panels: [{ id: 'data' }, { id: 'privacy' }] }]} panels={[
    { id: 'account', title: t.profile.page.panels.account, view: account },
    { id: 'data', title: t.profile.page.panels.data, view: data, fit: true, min: 160 },
    { id: 'privacy', title: t.profile.page.panels.privacy, view: privacy, fit: true, min: 200 },
  ]} />
  <p class="dim small legal">{t.profile.page.legal(APP_VERSION)}</p>
</div>
