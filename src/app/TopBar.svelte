<script lang="ts">
  import Help from '../lib/ui/Help.svelte';
  import { game } from '../lib/state/game.svelte.ts';
  import { intel } from '../lib/state/intel.svelte.ts';
  import { pilot } from '../lib/state/pilot.svelte.ts';
  import { settings } from '../lib/state/settings.svelte.ts';
  import { ago, isk } from '../lib/ui/format.ts';
  import Icon from '../lib/ui/Icon.svelte';
  import Sec from '../lib/ui/Sec.svelte';

  let now = $state(Date.now());
  $effect(() => {
    const timer = setInterval(() => (now = Date.now()), 15_000);
    return () => clearInterval(timer);
  });
  const here = $derived(pilot.systemId ? game.graph.get(pilot.systemId) : undefined);
  const eveTime = $derived(new Date(now).toISOString().slice(11, 16));
</script>

<header class="topbar">
  <strong>EVE Explorer</strong>
  <span title="Ora di gioco">{eveTime} <span class="dim">EVE</span></span>
  <span class={['live', { on: intel.live }]} title="Kill in tempo reale da zKillboard"><span class="optional">{intel.live ? 'Kill in diretta' : 'Diretta spenta'}</span></span>
  <span class="dim optional">Traffico CCP: {intel.updated ? ago(intel.updated, now) : 'in arrivo…'} <Help about="traffic" /></span>
  <span class="grow"></span>
  {#if Object.keys(settings.layout).length}<button class="btn quiet wide-only" onclick={() => (settings.layout = {})}><Icon name="refresh" size={15} />Rimetti a posto le schede</button>{/if}
  {#if pilot.session}
    {#if here}<span><Sec value={here.security} /> {here.name}</span>{/if}
    {#if pilot.wallet !== undefined}<span class="optional">{isk(pilot.wallet)} ISK</span>{/if}
    <strong>{pilot.session.name}</strong>
  {:else}
    <a href="#/profile">Collega il personaggio</a>
  {/if}
</header>
