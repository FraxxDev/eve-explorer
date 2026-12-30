<script lang="ts">
  import { allianceName } from '../../lib/api/esi.ts';
  import { t } from '../../lib/i18n/index.ts';
  import type { StarSystem } from '../../lib/domain/graph.ts';
  import { placeName } from '../../lib/state/places.ts';
  import { intel } from '../../lib/state/intel.svelte.ts';
  import Score from '../../lib/ui/Score.svelte';
  import Sec from '../../lib/ui/Sec.svelte';

  const { system, x, y }: { system: StarSystem; x: number; y: number } = $props();
  const activity = $derived((void intel.version, intel.activityOf(system.id)));
  const storms = $derived(intel.storms.get(system.index) ?? []);
  const risk = $derived(intel.riskOf(system));
  const owner = $derived((void intel.version, intel.ownerOf(system.id)));
</script>

<div class="tooltip" style:left="{x + 16}px" style:top="{y + 12}px" role="tooltip">
  <div class="row"><Sec value={system.security} /><strong class="grow">{system.name}</strong><Score score={risk.score} /></div>
  {#if placeName(system)}<p class="place">★ {placeName(system)}</p>{/if}
  <p class="dim">{system.region}{system.pirate ? ` · ${system.pirate}` : ''}</p>
  {#if owner}{#await allianceName(owner) then name}<p>{t.explore.system.owner(name)}</p>{:catch}{''}{/await}{/if}
  {#each storms as storm (storm.kind)}
    <p class={['storm-name', storm.kind]}>{t.explore.storm.names[storm.kind]}, {t.explore.storm.where(storm.strength === 'core', storm.distance)}{storm.kind === 'electric' ? `: ${t.explore.storm.noCloak}` : ''}</p>
  {/each}
  <p>{t.explore.tooltip.jumps(activity.jumps)} · {t.explore.tooltip.shipsLost(activity.shipKills)} <span class="dim">{t.explore.tooltip.lastHour}</span></p>
</div>
