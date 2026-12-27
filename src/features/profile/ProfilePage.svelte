<script lang="ts">
  import './profile.css';
  import { APP_VERSION } from '../../lib/config.ts';
  import { pilot } from '../../lib/state/pilot.svelte.ts';
  import Dock from '../../lib/ui/Dock.svelte';
  import CharacterPanel from './CharacterPanel.svelte';
  import DataPanel from './DataPanel.svelte';
  import LoginGuide from './LoginGuide.svelte';
  import PrivacyPanel from './PrivacyPanel.svelte';
</script>

{#snippet account()}{#if pilot.session}<CharacterPanel />{:else}<LoginGuide />{/if}{/snippet}
{#snippet data()}<DataPanel />{/snippet}
{#snippet privacy()}<PrivacyPanel />{/snippet}

<div class="profile-page">
  <Dock page="profile" columns={[{ grow: 3, panels: [{ id: 'account' }] }, { grow: 2, panels: [{ id: 'data' }, { id: 'privacy' }] }]} panels={[
    { id: 'account', title: 'Personaggio', view: account },
    { id: 'data', title: 'Dati di gioco', view: data, fit: true, min: 160 },
    { id: 'privacy', title: 'Dati personali', view: privacy, fit: true, min: 200 },
  ]} />
  <p class="dim small legal">EVE Explorer {APP_VERSION}, strumento gratuito non ufficiale. EVE Online e i relativi marchi e immagini sono di proprietà di CCP hf. Dati: CCP ESI e SDE, zKillboard, EVE-Scout. Calcolo dei fit: EVEShip.fit (MIT).</p>
</div>
