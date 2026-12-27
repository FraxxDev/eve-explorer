<script lang="ts">
  import { t } from '../../lib/i18n/index.ts';
  import { settings } from '../../lib/state/settings.svelte.ts';
  import Icon from '../../lib/ui/Icon.svelte';
  import { COLOR_MODES, SCALES, view } from './view.svelte.ts';

  const scale = $derived(SCALES[view.mode]);
</script>

<section class="panel legend" aria-label={t.explore.legend.aria}>
  <header>
    <h2 class="grow">{t.explore.legendTitle}</h2>
    <button class="btn icon quiet" title={t.explore.close} aria-label={t.explore.legend.closeAria} onclick={() => (settings.showLegend = false)}><Icon name="close" size={16} /></button>
  </header>
  <div class="body stack">
    <div>
      <h3>{t.explore.legend.color(COLOR_MODES[view.mode])}</h3>
      <div class="scale" style:background="linear-gradient(90deg, {scale.colors.join(', ')})"></div>
      <div class="ends"><span>{scale.from}</span><span>{scale.to}</span></div>
      <p class="dim small">{scale.note}</p>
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
    </ul>
    <p class="dim small">{t.explore.legend.hint}</p>
  </div>
</section>
