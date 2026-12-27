<script lang="ts">
  import Help from '../../lib/ui/Help.svelte';
  import { downloadUpdate } from '../../lib/data/static.ts';
  import { game } from '../../lib/state/game.svelte.ts';

  let percent = $state(-1);
  let failure = $state('');
  const { latest, outdated } = $derived(game);
  const day = (iso: string) => new Date(iso).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });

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
  <header><h2>Dati di gioco <Help about="gameData" /></h2></header>
  <div class="body stack">
    <p>Mappa, navi e moduli: versione <b class="bright">{game.build}</b> del {day(game.released)}.</p>
    {#if outdated}
      <p class="note warn">CCP ha pubblicato la versione {latest!.build} ({day(latest!.released)}).</p>
      {#if percent >= 0}
        <progress max="100" value={percent}></progress><p class="dim">Scarico e converto: {percent}%</p>
      {:else}<button class="btn primary" onclick={update}>Aggiorna dati (circa 30 MB)</button>{/if}
    {:else if latest}<p class="good">Sono aggiornati all'ultima versione di CCP.</p>
    {:else}<p class="dim">Non riesco a controllare se ci sono aggiornamenti.</p>{/if}
    {#if failure}<p class="note bad">{failure}</p>{/if}
  </div>
</section>
