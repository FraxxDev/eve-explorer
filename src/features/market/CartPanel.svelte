<script lang="ts">
  /** Lista della spesa: cosa comprare, dove conviene e in quante fermate. */
  import NewMark from '../../app/NewMark.svelte';
  import { PLEX } from '../../lib/config.ts';
  import type { CartPlan, CartStop } from '../../lib/domain/buying.ts';
  import { parseCargo } from '../../lib/domain/market.ts';
  import { t } from '../../lib/i18n/index.ts';
  import { game } from '../../lib/state/game.svelte.ts';
  import { intel } from '../../lib/state/intel.svelte.ts';
  import { locate, type Spot } from '../../lib/state/locations.ts';
  import { notify } from '../../lib/state/notices.svelte.ts';
  import { settings } from '../../lib/state/settings.svelte.ts';
  import { ago, dec, int, isk } from '../../lib/ui/format.ts';
  import Help from '../../lib/ui/Help.svelte';
  import Icon from '../../lib/ui/Icon.svelte';
  import Score from '../../lib/ui/Score.svelte';
  import Sec from '../../lib/ui/Sec.svelte';
  import TypeIcon from '../../lib/ui/TypeIcon.svelte';
  import TypeSearch from '../../lib/ui/TypeSearch.svelte';
  import { travelTo } from '../sell/travel.ts';
  import { cart, planKey } from './cart.svelte.ts';
  import ItemLink from './ItemLink.svelte';
  import { market } from './market.svelte.ts';
  import { near } from './near.svelte.ts';
  import NearOptions from './NearOptions.svelte';
  import { origin } from './origin.svelte.ts';

  const options = game.items.filter((i) => i.id !== PLEX);
  let pasting = $state(false);
  let text = $state('');
  let clearing = $state(false);
  const { plan, plans, best } = $derived(cart);
  const JUMP_COSTS = [0, 100_000, 250_000, 500_000, 1_000_000, 2_000_000];
  /** Ciò che manca a questo piano ma non a quello migliore: si trova, facendo più strada. */
  const skipped = $derived(plan && plan !== best ? plan.missing.filter((m) => (best!.missing.find((b) => b.typeId === m.typeId)?.quantity ?? 0) < m.quantity) : []);
  const nowhere = $derived(plan?.missing.filter((m) => !skipped.includes(m)) ?? []);
  const named = (missing: CartPlan['missing']) => missing.map((m) => `${int(m.quantity)} × ${game.typeName(m.typeId)}`).join(', ');

  let names = $state.raw<Map<number, Spot>>(new Map());
  const stations = $derived((plan?.stops ?? []).map((s) => s.station).sort().join());
  $effect(() => {
    if (!stations) return;
    let current = true;
    locate(stations.split(',').map(Number)).then((found) => { if (current) names = found; }, () => undefined);
    return () => (current = false);
  });

  function paste() {
    const { lines, skipped } = parseCargo(text, game.typeId);
    const good = lines.filter((l) => l.typeId !== PLEX);
    for (const line of good) cart.add(line.typeId, line.quantity);
    const unknown = Object.values(skipped).flat();
    if (unknown.length) notify(t.market.cart.unknown(unknown.join(', ')), 'warn');
    // Le righe non riconosciute restano lì da correggere.
    text = unknown.join('\n');
    pasting = unknown.length > 0;
  }

  /** Il formato che la finestra Multibuy del gioco accetta: una riga per oggetto. */
  async function copy(stop: CartStop) {
    await navigator.clipboard.writeText(stop.lines.map((l) => `${game.typeName(l.typeId)} ${l.pieces}`).join('\n'));
    notify(t.market.cart.copied, 'good');
  }

  const systemOf = (stop: CartStop) => game.graph.get(stop.systemId)!;
</script>

<section class="panel cart">
  <header>
    <h2 class="grow">{t.market.panels.cart} {#if settings.cart.length}<span class="dim small">{t.market.cart.summary(settings.cart.length, dec(cart.volume))}</span>{/if} <Help about="cart" /> <NewMark id="cart" /></h2>
    <button class={['btn icon quiet', { on: pasting }]} title={t.market.cart.paste} aria-label={t.market.cart.paste} aria-pressed={pasting} onclick={() => (pasting = !pasting)}><Icon name="copy" size={16} /></button>
    <button class="btn icon quiet" title={t.market.cart.clear} aria-label={t.market.cart.clear} disabled={!settings.cart.length} onclick={() => (clearing = true)}><Icon name="trash" size={16} /></button>
    {#if cart.open && market.item !== undefined && market.item !== PLEX}<button class="btn icon quiet" title={t.market.cart.close} aria-label={t.market.cart.close} onclick={() => (cart.open = false)}><Icon name="close" size={16} /></button>{/if}
  </header>
  <div class="body flush">
    {#if clearing}<div class="note warn stack" role="alertdialog" aria-label={t.market.cart.clear}><p>{t.market.cart.clearSure}</p><div class="row"><button class="btn" onclick={() => (clearing = false)}>{t.explore.cancel}</button><button class="btn primary" onclick={() => { cart.clear(); clearing = false; }}>{t.market.cart.clear}</button></div></div>{/if}
    <div class="add">
      <TypeSearch {options} placeholder={t.market.cart.add} aria={t.market.cart.add} empty={t.market.catalogue.empty} onpick={(id) => cart.add(id, 1)} />
      {#if pasting}
        <textarea class="input" bind:value={text} placeholder={'Core Scanner Probe I 16\nNanite Repair Paste 50'} aria-label={t.market.cart.paste} spellcheck="false"></textarea>
        <button class="btn" disabled={!text.trim()} onclick={paste}><Icon name="plus" size={15} />{t.market.cart.addList}</button>
      {/if}
    </div>
    {#if settings.cart.length}
      <ul class="lines">
        {#each settings.cart as { typeId, quantity } (typeId)}
          <li class="row">
            <TypeIcon id={typeId} name={game.typeName(typeId)} size={24} /><span class="grow"><ItemLink type={typeId} /></span>
            <input class="input" type="number" min="1" step="1" value={quantity} aria-label={t.market.cart.quantityOf(game.typeName(typeId))} onchange={(e) => { cart.resize(typeId, e.currentTarget.valueAsNumber); e.currentTarget.value = String(settings.cart.find((l) => l.typeId === typeId)?.quantity ?? 1); }} />
            <button class="btn icon quiet" title={t.market.cart.remove} aria-label={t.market.cart.removeNamed(game.typeName(typeId))} onclick={() => cart.remove(typeId)}><Icon name="close" size={14} /></button>
          </li>
        {/each}
      </ul>
      <div class="options">
        <NearOptions />
        <label class="field"><span>{t.market.cart.jumpCost}</span><select class="input" bind:value={settings.cartJumpCost}>{#each JUMP_COSTS as value (value)}<option {value}>{value ? t.market.cart.perJump(isk(value)) : t.market.cart.priceOnly}</option>{/each}</select></label>
      </div>
      <div class="add">
        <button class="btn primary" onclick={() => cart.search()} disabled={cart.searching || !near.regions}>{cart.searching ? t.market.cart.reading(Math.floor(cart.progress * 100)) : cart.found && !cart.stale ? t.market.cart.again(ago(cart.found.at)) : t.market.cart.search}</button>
        {#if !near.regions}<p class="note warn small">{t.market.cart.none(near.highOnly)}</p>
        {:else if cart.stale && !cart.searching}<p class="dim small">{t.market.cart.stale}</p>{/if}
      </div>
      {#if cart.failure}<p class="note bad">{t.market.hubs.unavailable(cart.failure)}</p>{/if}
      {#if cart.found && !cart.stale && near.regions}
        {#if cart.found.failed}<p class="note warn small">{t.market.cart.partial(cart.found.failed)}</p>{/if}
        {#if plan}
          {#if plans.length > 1}
            <div class="plans" role="group" aria-label={t.market.cart.stopsLabel}>
              {#each plans as p (planKey(p))}
                <button class={['btn', { on: p === plan }]} aria-pressed={p === plan} onclick={() => (cart.chosen = planKey(p))}><span>{t.market.cart.stops(p.stops.length)}</span><b class="bright">{isk(p.cost)}</b><span class="small">{t.market.buy.jumps(p.jumps)}</span>{#if p.missing.length}<span class="warn small">{t.market.cart.incomplete}</span>{/if}</button>
              {/each}
            </div>
          {/if}
          {#each plan.stops as stop, i (stop.station)}
            {const system = $derived(systemOf(stop))}
            <div class="stop">
              <div class="row">
                <span class="grow"><b class="bright">{i + 1}.</b> <Sec value={system.security} /> <span class="bright">{system.name}</span> <span class="dim small">{i ? t.market.cart.further(stop.jumps) : stop.jumps ? t.market.buy.jumps(stop.jumps) : t.market.buy.here}</span>{#if system.band !== 'high'} <Score score={intel.scoreOf(system.index)} />{/if}</span>
                <b class="bright num">{isk(stop.cost)}</b>
              </div>
              <p class="dim small">{names.get(stop.station)?.name ?? '…'}</p>
              <ul class="small">{#each stop.lines as line (line.typeId)}<li class="row"><span class="grow">{int(line.pieces)} × {game.typeName(line.typeId)}</span><span class="num">{isk(line.cost)}</span></li>{/each}</ul>
              <button class="btn" title={t.market.cart.copyHint} onclick={() => copy(stop)}><Icon name="copy" size={15} />{t.market.cart.copy}</button>
            </div>
          {/each}
          {#if nowhere.length}<p class="note warn small">{t.market.cart.missing(named(nowhere), near.highOnly)}</p>{/if}
          {#if skipped.length}<p class="note warn small">{t.market.cart.skipped(named(skipped))}</p>{/if}
          <div class="add total">
            <div class="row"><span class="grow">{t.market.buy.total} <span class="dim small">{plan.jumps ? t.market.buy.jumps(plan.jumps) : t.market.buy.here}</span></span><b class="bright">{isk(plan.cost)}</b></div>
            <button class="btn" onclick={() => travelTo({ stops: plan.stops.map((s) => ({ system: systemOf(s) })) }, origin.system!.index)} disabled={!plan.jumps}><Icon name="explore" size={15} />{t.market.buy.go}</button>
          </div>
        {:else}<p class="empty">{t.market.cart.none(near.highOnly)}</p>{/if}
      {/if}
    {:else}<p class="empty">{t.market.cart.empty}</p>{/if}
  </div>
</section>
