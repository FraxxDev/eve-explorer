<script lang="ts">
  import Help from '../../lib/ui/Help.svelte';
  import './sell.css';
  import { go } from '../../app/router.svelte.ts';
  import { getCargo } from '../../lib/api/character.ts';
  import { parseCargo, salesTax } from '../../lib/domain/market.ts';
  import { game } from '../../lib/state/game.svelte.ts';
  import { notify, notifyError } from '../../lib/state/notices.svelte.ts';
  import { pilot } from '../../lib/state/pilot.svelte.ts';
  import { route } from '../../lib/state/route.svelte.ts';
  import { settings } from '../../lib/state/settings.svelte.ts';
  import { dec } from '../../lib/ui/format.ts';
  import Icon from '../../lib/ui/Icon.svelte';
  import SystemSearch from '../../lib/ui/SystemSearch.svelte';
  import { view } from '../explore/view.svelte.ts';
  import BuyerList from './BuyerList.svelte';
  import { cargo } from './cargo.svelte.ts';
  import { findBuyers, type Buyer } from './find-buyers.ts';

  let buyers = $state.raw<Buyer[]>([]);
  let searching = $state(false);
  let searched = $state(false);

  const parsed = $derived(parseCargo(cargo.text, game.typeId));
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
    if (!origin) return;
    searching = true;
    try {
      buyers = await findBuyers(parsed.lines, origin.index);
      searched = true;
    } catch (error) {
      notifyError(error, 'Mercato');
    } finally {
      searching = false;
    }
  }

  function travel(buyer: Buyer) {
    route.goTo(buyer.system.index, origin!.index);
    view.focus(route.path);
    go('explore');
  }
</script>

<div class="page sell-page">
  <section class="panel">
    <header><h2>Il tuo bottino</h2></header>
    <div class="body stack">
      <p class="dim">Nel gioco apri la stiva, premi <b class="bright">Ctrl+A</b> e <b class="bright">Ctrl+C</b>, poi incolla qui.</p>
      <textarea class="input" bind:value={cargo.text} placeholder={'Logic Circuit\t12\nIntact Armor Plates\t8'} aria-label="Contenuto della stiva" spellcheck="false"></textarea>
      {#if pilot.session}<button class="btn" onclick={readShip}><Icon name="download" />Leggi dalla nave</button>{/if}
      {#if parsed.unknown.length}<p class="note warn">Non riconosciuti: {parsed.unknown.slice(0, 5).join(', ')}{parsed.unknown.length > 5 ? '…' : ''}</p>{/if}
      <div class="field"><span>Ti trovi in</span><SystemSearch value={origin} placeholder="Sistema attuale" onpick={(s) => (cargo.origin = s.id)} /></div>
      <label class="field"><span>Skill Accounting: <b class="bright">{settings.accounting}</b> (tassa {dec(salesTax(settings.accounting) * 100)}%) <Help about="accounting" /></span><input type="range" min="0" max="5" bind:value={settings.accounting} disabled={!!pilot.skills} /></label>
      <div class="row"><label class="switch"><input type="checkbox" bind:checked={settings.allowLowsecSale} /> Includi stazioni in lowsec</label><Help about="lowsec" /></div>
      <button class="btn primary" onclick={search} disabled={searching || !parsed.lines.length || !origin}>{searching ? 'Confronto i mercati…' : 'Trova dove vendere'}</button>
      <p class="dim small">{parsed.lines.length} oggetti diversi · {dec(volume)} m³</p>
    </div>
  </section>
  <BuyerList {buyers} {searched} ontravel={travel} />
</div>
