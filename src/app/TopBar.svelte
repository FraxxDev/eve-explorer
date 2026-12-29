<script lang="ts">
  import Help from '../lib/ui/Help.svelte';
  import { language, LANGUAGES, t, type Language } from '../lib/i18n/index.ts';
  import { game } from '../lib/state/game.svelte.ts';
  import { intel } from '../lib/state/intel.svelte.ts';
  import { pilot } from '../lib/state/pilot.svelte.ts';
  import { changeLanguage, settings } from '../lib/state/settings.svelte.ts';
  import { ago, isk } from '../lib/ui/format.ts';
  import Icon from '../lib/ui/Icon.svelte';
  import Sec from '../lib/ui/Sec.svelte';
  import { enableSound, play } from '../lib/ui/sound.ts';
  import { overlay } from '../features/overlay/overlay.svelte.ts';
  import { notify } from '../lib/state/notices.svelte.ts';
  import NewMark from './NewMark.svelte';
  import PanelMenu from './PanelMenu.svelte';

  let now = $state(Date.now());
  $effect(() => {
    const timer = setInterval(() => (now = Date.now()), 15_000);
    return () => clearInterval(timer);
  });
  function toggleSounds() {
    settings.sounds = !settings.sounds;
    enableSound(settings.sounds);
    play('on');
  }
  /** Nei browser che non hanno la finestrella il pulsante resta, ma spiega perché non si apre. */
  function toggleOverlay() {
    if (overlay.supported) void overlay.toggle();
    else notify(t.overlay.unsupported, 'warn');
  }
  const here = $derived(pilot.systemId ? game.graph.get(pilot.systemId) : undefined);
  const eveTime = $derived(new Date(now).toISOString().slice(11, 16));
</script>

<header class="topbar">
  <strong class="optional">EVE Explorer</strong>
  <span title={t.app.gameTime}>{eveTime} <span class="dim">EVE</span></span>
  <span class={['live', { on: intel.live }]} title={t.app.liveHint}><span class="optional">{intel.live ? t.app.liveOn : t.app.liveOff}</span></span>
  <span class="dim optional">{t.app.traffic(intel.updated ? ago(intel.updated, now) : t.app.trafficLoading)} <Help about="traffic" /></span>
  <span class="grow"></span>
  <select class="language" title={t.app.language} aria-label={t.app.language} value={language} onchange={(e) => changeLanguage(e.currentTarget.value as Language)}>
    {#each Object.entries(LANGUAGES) as [code, { name }] (code)}<option value={code} title={name}>{code.toUpperCase()}</option>{/each}
  </select>
  <span class="sounds"><button class="btn icon quiet" title={settings.sounds ? t.app.muteSounds : t.app.unmuteSounds} aria-label={t.app.sounds} aria-pressed={settings.sounds} onclick={toggleSounds}><Icon name={settings.sounds ? 'sound' : 'muted'} size={16} /></button><span class="optional"><Help about="sounds" /></span></span>
  <span class="overlay-toggle"><button class={['btn icon quiet', { on: overlay.open }]} title={overlay.open ? t.overlay.close : t.overlay.open} aria-label={overlay.open ? t.overlay.close : t.overlay.open} aria-pressed={overlay.open} aria-disabled={!overlay.supported} onclick={toggleOverlay}><Icon name="overlay" size={16} /></button><NewMark id="overlay" /><span class="optional"><Help about="overlay" /></span></span>
  <PanelMenu />
  {#if pilot.session}
    {#if here}<span><Sec value={here.security} /> {here.name}</span>{/if}
    {#if pilot.wallet !== undefined}<span class="optional">{isk(pilot.wallet)} ISK</span>{/if}
    <strong>{pilot.session.name}</strong>
  {:else}
    <a href="#/profile">{t.app.connect}</a>
  {/if}
</header>
