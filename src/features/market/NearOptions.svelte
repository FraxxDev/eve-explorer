<script lang="ts">
  /** Da dove, fin dove e in quali sistemi cercare chi vende. */
  import { t } from '../../lib/i18n/index.ts';
  import { rulesOf } from '../../lib/state/roads.ts';
  import { settings } from '../../lib/state/settings.svelte.ts';
  import RoadChoice from '../../lib/ui/RoadChoice.svelte';
  import SystemSearch from '../../lib/ui/SystemSearch.svelte';
  import { cargo } from '../sell/cargo.svelte.ts';
  import { origin } from './origin.svelte.ts';
</script>

<div class="field"><span>{t.market.calculator.from}</span><SystemSearch value={origin.system} placeholder={t.market.currentSystem} onpick={(s) => (cargo.origin = s.id)} /></div>
<label class="field"><span>{t.market.buy.within} <b class="bright">{t.market.buy.jumps(settings.buyJumps)}</b></span><input type="range" min="0" max="30" bind:value={settings.buyJumps} /></label>
<label class="field"><span>{t.market.buy.where}</span><select class="input" bind:value={settings.buyBand}><option value="high">{t.market.buy.onlyHigh}</option><option value="any">{t.market.buy.anywhere}</option></select></label>
<RoadChoice load="cargo" />
{#if settings.buyBand === 'any' && rulesOf('cargo').style === 'high'}<p class="note small wide-row">{t.market.buy.outsideOut}</p>{/if}
