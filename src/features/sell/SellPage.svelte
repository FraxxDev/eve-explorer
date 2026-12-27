<script lang="ts">
  import { untrack } from 'svelte';
  import Help from '../../lib/ui/Help.svelte';
  import './sell.css';
  import { getCargo } from '../../lib/api/character.ts';
  import { parseCargo } from '../../lib/domain/market.ts';
  import { game } from '../../lib/state/game.svelte.ts';
  import { notify, notifyError } from '../../lib/state/notices.svelte.ts';
  import { pilot } from '../../lib/state/pilot.svelte.ts';
  import { route } from '../../lib/state/route.svelte.ts';
  import { settings } from '../../lib/state/settings.svelte.ts';
  import { dec, int } from '../../lib/ui/format.ts';
  import Dock from '../../lib/ui/Dock.svelte';
  import Icon from '../../lib/ui/Icon.svelte';
  import SystemSearch from '../../lib/ui/SystemSearch.svelte';
  import BuyerList from './BuyerList.svelte';
  import { cargo } from './cargo.svelte.ts';
  import { compareSales, loadMarkets, waitDays, type Markets } from './find-buyers.ts';
  import LeftOut from './LeftOut.svelte';
  import SaleOptions from './SaleOptions.svelte';
  import { travelTo } from './travel.ts';

  let markets = $state.raw<Markets | undefined>();
  let searching = $state(false);
  let progress = $state('');
  const buyers = $derived(markets ? compareSales(markets) : []);

  const parsed = $derived(parseCargo(cargo.text, game.typeId, game.isShipGroup));
  const volume = $derived(parsed.lines.reduce((sum, l) => sum + game.typeVolume(l.typeId) * l.quantity, 0));
  const origin = $derived(game.graph.get(cargo.origin ?? pilot.systemId ?? 0)
    ?? game.graph.systems[route.path.at(-1) ?? -1] ?? game.graph.get(settings.startSystem));

  async function readShip() {
    try {
      const items = await getCargo(pilot.access!);
      cargo.text = items.map((i) => `${game.typeName(i.typeId)}\t${i.quantity}`).join('\n');
      if (!items.length) notify('Stiva vuota per CCP: il dato si aggiorna ogni ora, prova a incollare', 'warn');
    } catch (error) {
      notifyError(error, 'Lettura della stiva');
    }
  }

  async function search() {
    if (!origin || searching) return;
    searching = true;
    progress = 'Leggo gli ordini…';
    try {
      markets = await loadMarkets(parsed.lines, origin.index, (done, total) => {
        progress = total > 50 ? `Leggo gli ordini: ${Math.floor((done / total) * 100)}%` : 'Leggo gli ordini…';
      });
      if (markets.failed) notify(`CCP non ha risposto a ${markets.failed} richieste: per qualche oggetto il confronto può essere incompleto`, 'warn');
    } catch (error) {
      notifyError(error, 'Mercato');
    } finally {
      searching = false;
    }
  }

  // Per stimare gli ordini serve lo storico, che si scarica solo se si accetta di aspettare.
  $effect(() => {
    if (waitDays() > 0 && markets && !markets.withHistory) untrack(() => void search());
  });
</script>

{#snippet loot()}
  <section class="panel loot">
    <header><h2>Il tuo bottino <Help about="cargo" /></h2></header>
    <div class="body stack">
      <p class="dim">Nel gioco apri la stiva, premi <b class="bright">Ctrl+A</b> e <b class="bright">Ctrl+C</b>, poi incolla qui.</p>
      <textarea class="input" bind:value={cargo.text} placeholder={'Logic Circuit\t12\nIntact Armor Plates\t8'} aria-label="Contenuto della stiva" spellcheck="false"></textarea>
      {#if pilot.session}<button class="btn" onclick={readShip}><Icon name="download" />Leggi dalla nave</button>{/if}
      {#if parsed.rows}<p class="dim small">{parsed.rows === 1 ? '1 riga letta' : `${int(parsed.rows)} righe lette`} · {parsed.lines.length === 1 ? '1 oggetto' : `${int(parsed.lines.length)} oggetti diversi`} da vendere · {dec(volume)} m³</p>{/if}
      <LeftOut {parsed} />
      <div class="field"><span>Ti trovi in</span><SystemSearch value={origin} placeholder="Sistema attuale" onpick={(s) => (cargo.origin = s.id)} /></div>
      <SaleOptions />
      <button class="btn primary" onclick={search} disabled={searching || !parsed.lines.length || !origin}>{searching ? progress : 'Trova dove vendere'}</button>
    </div>
  </section>
{/snippet}

{#snippet results()}
  <section class="panel">
    <header><h2 class="grow">Dove vendere <Help about="selling" /></h2><span class="dim small">Netto, tasse e commissioni già tolte</span></header>
    <div class="body flush"><BuyerList {buyers} empty={markets ? 'Nessun compratore a un prezzo onesto per questi oggetti.' : 'Incolla il bottino per confrontare hub e mercati vicini.'} ontravel={(b) => travelTo(b, markets!.origin)} /></div>
  </section>
{/snippet}

<Dock page="sell" columns={[{ width: 340, panels: [{ id: 'loot' }] }, { panels: [{ id: 'results' }] }]} panels={[
  { id: 'loot', title: 'Il tuo bottino', view: loot, min: 260 },
  { id: 'results', title: 'Dove vendere', view: results, min: 200 },
]} />
