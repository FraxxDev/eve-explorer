<script lang="ts">
  import Help from '../../lib/ui/Help.svelte';
  import { downloadUpdate } from '../../lib/data/static.ts';
  import { game } from '../../lib/state/game.svelte.ts';
  import Rich from '../../lib/ui/Rich.svelte';
  import { locale, t } from '../../lib/i18n/index.ts';

  let percent = $state(-1);
  let failure = $state('');
  const { latest, outdated } = $derived(game);
  const day = (iso: string) => new Date(iso).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });

  async function update() {
    failure = '';
    percent = 0;
    try {
      await downloadUpdate(latest!.build, (p) => (percent = p));
      location.reload();
    } catch (error) {
      failure = error instanceof Error ? error.message : String(error);
      percent = -1;
    }
  }
</script>

<section class="panel">
  <header><h2>{t.profile.data.title} <Help about="gameData" /></h2></header>
  <div class="body stack">
    <p><Rich text={t.profile.data.version(game.build, day(game.released))} /></p>
    {#if outdated}
      <p class="note warn">{t.profile.data.published(latest!.build, day(latest!.released))}</p>
      {#if percent >= 0}
        <progress max="100" value={percent}></progress><p class="dim">{t.profile.data.converting(percent)}</p>
      {:else}<button class="btn primary" onclick={update}>{t.profile.data.update}</button>{/if}
    {:else if latest}<p class="good">{t.profile.data.upToDate}</p>
    {:else}<p class="dim">{t.profile.data.cannotCheck}</p>{/if}
    {#if failure}<p class="note bad">{failure}</p>{/if}
  </div>
</section>
