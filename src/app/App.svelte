<script lang="ts">
  import './app.css';
  import { onMount } from 'svelte';
  import ExplorePage from '../features/explore/ExplorePage.svelte';
  import FitPage from '../features/fit/FitPage.svelte';
  import ProfilePage from '../features/profile/ProfilePage.svelte';
  import SellPage from '../features/sell/SellPage.svelte';
  import SitesPage from '../features/sites/SitesPage.svelte';
  import { game } from '../lib/state/game.svelte.ts';
  import { intel } from '../lib/state/intel.svelte.ts';
  import { notify, notifyError } from '../lib/state/notices.svelte.ts';
  import { pilot } from '../lib/state/pilot.svelte.ts';
  import { autosaveSettings, loadSettings, settings } from '../lib/state/settings.svelte.ts';
  import Icon from '../lib/ui/Icon.svelte';
  import Neocom from './Neocom.svelte';
  import Notices from './Notices.svelte';
  import { router } from './router.svelte.ts';
  import TopBar from './TopBar.svelte';
  import { watchRoute } from './watch-route.ts';

  const REFRESH_EVERY = 5 * 60_000;
  let ready = $state(false);
  let failure = $state('');

  onMount(() => {
    const refresh = () => intel.refresh().catch((e) => notifyError(e, 'Dati CCP'));
    let timer: ReturnType<typeof setInterval>;
    let unwatch = () => {};
    (async () => {
      try {
        await Promise.all([loadSettings(), game.load()]);
        ready = true;
        void pilot.start();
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
    if (game.outdated) notify('CCP ha pubblicato nuovi dati di gioco: aggiornali da Profilo');
  }

  // Solo dopo il caricamento, per non sovrascrivere le preferenze salvate.
  $effect(() => {
    if (ready) autosaveSettings();
  });

  $effect(() => {
    if (ready && settings.liveKills) return intel.startLive();
  });
</script>

{#if ready}
  {@render shell()}
{:else}
  <div class="boot" role="status">
    <Icon name={failure ? 'warn' : 'explore'} size={46} />
    <p>{failure ? `Avvio non riuscito: ${failure}` : 'Carico la mappa di New Eden…'}</p>
  </div>
{/if}
<Notices />

{#snippet shell()}
  <div class="shell">
    <Neocom />
    <TopBar />
    <main class="content">
      {#if router.section === 'explore'}<ExplorePage />
      {:else if router.section === 'fit'}<FitPage />
      {:else if router.section === 'sell'}<SellPage />
      {:else if router.section === 'sites'}<SitesPage />
      {:else}<ProfilePage />{/if}
    </main>
  </div>
{/snippet}
