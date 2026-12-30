<script lang="ts">
  import { t } from '../../lib/i18n/index.ts';
  import { settings } from '../../lib/state/settings.svelte.ts';
  import { allianceName } from '../../lib/api/esi.ts';
  import { allianceColor } from '../../lib/domain/sovereignty.ts';
  import { intel } from '../../lib/state/intel.svelte.ts';
  import Icon from '../../lib/ui/Icon.svelte';
  import { COLOR_MODES, scaleOf, UNCLAIMED, view } from './view.svelte.ts';

  /** Alleanze elencate nella legenda. */
  const SHOWN = 10;
  const scale = $derived(scaleOf(view.mode));
  const owners = $derived(view.mode === 'alliance' ? intel.holdings() : []);
</script>

<section class="panel legend" aria-label={t.explore.legend.aria}>
  <header>
    <h2 class="grow">{t.explore.legendTitle}</h2>
    <button class="btn icon quiet" title={t.explore.close} aria-label={t.explore.legend.closeAria} onclick={() => (settings.showLegend = false)}><Icon name="close" size={16} /></button>
  </header>
  <div class="body stack">
    <div>
      <h3>{t.explore.legend.color(COLOR_MODES[view.mode])}</h3>
      {#if scale}
        <div class="scale" style:background="linear-gradient(90deg, {scale.colors.join(', ')})"></div>
        <div class="ends"><span>{scale.from}</span><span>{scale.to}</span></div>
        <p class="dim small">{scale.note}</p>
      {:else}
        <p class="dim small">{t.explore.alliances.note}</p>
        {#if owners.length}
          <h4>{t.explore.alliances.largest}</h4>
          <ul class="alliances">
            {#each owners.slice(0, SHOWN) as { alliance, systems } (alliance)}
              <li><span class="swatch" style:background={allianceColor(alliance)}></span>
                <span class="grow">{#await allianceName(alliance)}…{:then name}{name}{:catch}#{alliance}{/await}</span><span class="dim">{t.explore.alliances.systems(systems)}</span></li>
            {/each}
            <li><span class="swatch" style:background={UNCLAIMED}></span><span class="grow">{t.explore.alliances.npc}</span></li>
          </ul>
          {#if owners.length > SHOWN}<p class="dim small">{t.explore.alliances.others(owners.length - SHOWN)}</p>{/if}
        {:else}<p class="dim small">{t.explore.alliances.loading}</p>{/if}
      {/if}
    </div>
    <ul class="symbols">
      <li><svg viewBox="0 0 24 24" class="kill"><circle cx="12" cy="12" r="3" class="dot" /><circle cx="12" cy="12" r="10" class="wave" /></svg>
        <span><b>{t.explore.legend.kill}</b>{t.explore.legend.killText}{settings.liveKills ? '' : t.explore.legend.killOff}</span></li>
      <li><svg viewBox="0 0 24 24"><path d="M1 12h22" stroke="var(--route)" stroke-width="3" /><path d="M1 12h22" stroke="#fff3d8" stroke-width="2" stroke-dasharray="3 6" /></svg>
        <span><b>{t.explore.legend.route}</b>{t.explore.legend.routeText}</span></li>
      <li><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="#17110a" stroke="var(--route)" stroke-width="1.5" /><text x="12" y="16">1</text></svg>
        <span><b>{t.explore.legend.stop}</b>{t.explore.legend.stopText}</span></li>
      <li><svg viewBox="0 0 24 24"><path d="M12 3l7 16-7-4-7 4z" fill="var(--accent)" /></svg>
        <span><b>{t.explore.legend.pilot}</b>{t.explore.legend.pilotText}</span></li>
      <li><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" stroke="var(--accent)" stroke-width="2" /></svg>
        <span><b>{t.explore.legend.selected}</b>{t.explore.legend.selectedText}</span></li>
      <li><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7" stroke="var(--place)" stroke-width="2" /></svg>
        <span><b>{t.explore.legend.place}</b>{t.explore.legend.placeText}</span></li>
      <li><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" stroke="var(--bad)" stroke-width="2" /></svg>
        <span><b>{t.explore.legend.avoid}</b>{t.explore.legend.avoidText}</span></li>
      <li><svg viewBox="0 0 24 24"><path d="M1 8h22" stroke="#7a94a0" /><path d="M1 16h22" stroke="#99699f" /></svg>
        <span><b>{t.explore.legend.gates}</b>{t.explore.legend.gatesText}</span></li>
      <li><svg viewBox="0 0 24 24"><path d="M1 12h22" stroke="rgb(178 132 230)" stroke-width="1.5" stroke-dasharray="4 4" /></svg>
        <span><b>{t.explore.legend.wormholes}</b>{t.explore.legend.wormholesText}</span></li>
      <li><svg viewBox="0 0 24 24"><defs><pattern id="storm-stripes" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0v5" stroke="var(--storm-electric)" stroke-width="3" /></pattern></defs>
          <circle cx="12" cy="12" r="11" fill="url(#storm-stripes)" opacity="0.6" /><circle cx="12" cy="12" r="7.5" fill="#0b0e10" stroke="var(--storm-electric)" stroke-width="1.5" /><path d="M13.5 6.500l-5 6.500h3l-1.500 5 5.500-7h-3z" fill="var(--storm-electric)" /></svg>
        <span><b>{t.explore.legend.electricStorm}</b>{t.explore.legend.electricStormText}</span></li>
      <li><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="var(--storm)" opacity="0.3" /><circle cx="12" cy="12" r="7.5" fill="#0b0e10" stroke="var(--storm)" stroke-width="1.5" /><text x="12" y="16">G</text></svg>
        <span><b>{t.explore.legend.otherStorm}</b>{t.explore.legend.otherStormText}</span></li>
      <li><svg viewBox="0 0 24 24"><path d="M12 5l7 14H5z" fill="var(--new)" /></svg>
        <span><b>{t.explore.legend.novelty}</b>{t.explore.legend.noveltyText}</span></li>
    </ul>
    <p class="dim small">{t.explore.legend.hint}</p>
  </div>
</section>
