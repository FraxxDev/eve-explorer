<script lang="ts">
  import './app.css';
  import { onMount } from 'svelte';
  import ExplorePage from '../features/explore/ExplorePage.svelte';
  import FitPage from '../features/fit/FitPage.svelte';
  import HangarPage from '../features/hangar/HangarPage.svelte';
  import WalletPage from '../features/wallet/WalletPage.svelte';
  import GuidePage from '../features/guide/GuidePage.svelte';
  import MarketPage from '../features/market/MarketPage.svelte';
  import { jobs } from '../features/production/industry/jobs.svelte.ts';
  import ProductionPage from '../features/production/ProductionPage.svelte';
  import ProfilePage from '../features/profile/ProfilePage.svelte';
  import SellPage from '../features/sell/SellPage.svelte';
  import SkillsPage from '../features/skills/SkillsPage.svelte';
  import SitesPage from '../features/sites/SitesPage.svelte';
  import { t } from '../lib/i18n/index.ts';
  import { colonies } from '../lib/state/colonies.svelte.ts';
  import { game } from '../lib/state/game.svelte.ts';
  import { intel } from '../lib/state/intel.svelte.ts';
  import { notify, notifyError } from '../lib/state/notices.svelte.ts';
  import { pilot } from '../lib/state/pilot.svelte.ts';
  import { training } from '../lib/state/training.svelte.ts';
  import { autosaveSettings, loadSettings, settings } from '../lib/state/settings.svelte.ts';
  import Icon from '../lib/ui/Icon.svelte';
  import { soundControls } from '../lib/ui/sound.ts';
  import { watchAlarms } from './alarms.svelte.ts';
  import Beta from './beta/Beta.svelte';
  import { followPilot } from './follow-pilot.svelte.ts';
  import Neocom from './Neocom.svelte';
  import { MARKS, NEWS } from './news.ts';
  import NewsCard from './NewsCard.svelte';
  import Notices from './Notices.svelte';
  import { router } from './router.svelte.ts';
  import TopBar from './TopBar.svelte';
  import { watchRoute } from './watch-route.ts';
  import Welcome from './Welcome.svelte';

  const REFRESH_EVERY = 5 * 60_000;
  /** Quanto aspettare CCP per salutare per nome chi sta tornando dal login. */
  const LOGIN_WAIT = 4000;
  /** Durata dell'ingresso dell'app, ritardi compresi (vedi .entering in app.css). */
  const ENTRANCE = 1500;
  const returning = new URLSearchParams(location.search).has('code');
  let ready = $state(false);
  let failure = $state('');
  let welcomed = $state(false);
  /** Vero solo durante l'ingresso, così le animazioni non si ripetono aprendo un pannello. */
  let entering = $state(false);
  let greeting = $state<string | undefined>();

  function enter() {
    entering = true;
    setTimeout(() => (entering = false), ENTRANCE);
  }

  followPilot();
  watchAlarms();
  onMount(soundControls);

  const greet = (name?: string) => (greeting ??= name ?? t.app.pilot);

  onMount(() => {
    const refresh = () => intel.refresh().catch((e) => notifyError(e, t.app.ccpData));
    let timer: ReturnType<typeof setInterval>;
    let unwatch = () => {};
    if (!returning) pilot.savedName().then(greet, () => greet());
    (async () => {
      try {
        const [known] = await Promise.all([loadSettings(), game.load()]);
        // Per chi apre l'app la prima volta è tutto nuovo: niente elenco di cambiamenti.
        if (!known) {
          // Alla prima apertura è tutto nuovo: niente da segnalare.
          settings.newsSeen = NEWS[0].id;
          settings.marksSeen = [...MARKS];
        }
        ready = true;
        void pilot.start().then(() => greet(pilot.session?.name));
        setTimeout(greet, LOGIN_WAIT);
        void refresh();
        void announceUpdate();
        timer = setInterval(refresh, REFRESH_EVERY);
        unwatch = watchRoute();
      } catch (error) {
        failure = error instanceof Error ? error.message : String(error);
      }
    })();
    return () => {
      clearInterval(timer);
      unwatch();
    };
  });

  async function announceUpdate() {
    await game.checkUpdate();
    if (game.outdated) notify(t.app.gameDataOutdated);
  }

  // Solo dopo il caricamento, per non sovrascrivere le preferenze salvate.
  $effect(() => {
    if (ready) autosaveSettings();
  });

  $effect(() => {
    if (ready && settings.liveKills) return intel.startLive();
  });

  const hasColonies = $derived(ready && pilot.can('esi-planets.manage_planets.v1'));
  $effect(() => {
    if (hasColonies) return colonies.watch();
  });
  jobs.start();
  training.start();
</script>

{#if ready}
  {@render shell()}
{/if}
{#if failure}
  <div class="boot" role="alert"><Icon name="warn" size={46} /><p>{t.app.startFailed(failure)}</p></div>
{:else if !welcomed}
  <Welcome name={greeting} {ready} onleave={enter} ondone={() => (welcomed = true)} />
{:else}
  <NewsCard />
{/if}
<Notices />
<Beta ready={welcomed} />

{#snippet shell()}
  <div class={['shell', { entering }]}>
    <Neocom />
    <TopBar />
    <main class="content">
      {#if router.section === 'explore'}<ExplorePage />
      {:else if router.section === 'fit'}<FitPage />
      {:else if router.section === 'sell'}<SellPage />
      {:else if router.section === 'market'}<MarketPage />
      {:else if router.section === 'production'}<ProductionPage />
      {:else if router.section === 'skills'}<SkillsPage />
      {:else if router.section === 'hangar'}<HangarPage />
      {:else if router.section === 'wallet'}<WalletPage />
      {:else if router.section === 'sites'}<SitesPage />
      {:else if router.section === 'guide'}<GuidePage />
      {:else}<ProfilePage />{/if}
    </main>
  </div>
{/snippet}
