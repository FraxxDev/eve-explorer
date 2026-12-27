<script lang="ts">
  import './profile.css';
  import { APP_VERSION } from '../../lib/config.ts';
  import { pilot } from '../../lib/state/pilot.svelte.ts';
  import CharacterPanel from './CharacterPanel.svelte';
  import DataPanel from './DataPanel.svelte';
  import LoginGuide from './LoginGuide.svelte';
  import PrivacyPanel from './PrivacyPanel.svelte';
</script>

<div class="page profile-page">
  {#if pilot.session}<CharacterPanel />{:else}<LoginGuide />{/if}
  <div class="stack">
    <DataPanel />
    <PrivacyPanel />
  </div>
  <p class="dim small legal">EVE Explorer {APP_VERSION}, strumento gratuito non ufficiale. EVE Online e i relativi marchi e immagini sono di proprietà di CCP hf. Dati: CCP ESI e SDE, zKillboard, EVE-Scout. Calcolo dei fit: EVEShip.fit (MIT).</p>
</div>
