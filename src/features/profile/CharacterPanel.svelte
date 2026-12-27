<script lang="ts">
  import RenewAccess from './RenewAccess.svelte';
  import Help from '../../lib/ui/Help.svelte';
  import { IMAGES } from '../../lib/config.ts';
  import { game } from '../../lib/state/game.svelte.ts';
  import { pilot } from '../../lib/state/pilot.svelte.ts';
  import { isk } from '../../lib/ui/format.ts';
  import { t } from '../../lib/i18n/index.ts';

  const system = $derived(pilot.systemId ? game.graph.get(pilot.systemId) : undefined);
</script>

{#if pilot.session}
  <section class="panel">
    <header><h2>{t.profile.character.title} <Help about="character" /></h2></header>
    <div class="body stack">
    <RenewAccess />
    <div class="character">
      <img src="{IMAGES}/characters/{pilot.session.characterId}/portrait?size=256" alt="" width="128" height="128" />
      <div class="stack">
        <h3>{pilot.session.name}</h3>
        <p>{system ? `${system.name}, ${system.region}` : t.profile.character.positionPending}<br /><span class="dim">{pilot.ship ? `${game.typeName(pilot.ship.typeId)} "${pilot.ship.name}"` : ''}</span></p>
        <p>{pilot.wallet === undefined ? '' : `${isk(pilot.wallet)} ISK`}</p>
        <button class="btn danger" onclick={() => pilot.logout()}>{t.profile.character.disconnect}</button>
      </div>
    </div>
    </div>
  </section>
{/if}
