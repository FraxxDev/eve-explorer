/** Scheda oggetto del Mercato: prezzi nei vari hub, ordini aperti e storico. */
import { t } from '../../lib/i18n/index.ts';
import { go } from '../../app/router.svelte.ts';
import { ordersFor, priceHistory, regionOrders } from '../../lib/api/esi.ts';
import { pool } from '../../lib/api/http.ts';
import { HUBS, PLEX, PLEX_REGION, type Hub } from '../../lib/config.ts';
import { acceptsAt, levels, weeklyChange, type DayPrice, type Level, type Order } from '../../lib/domain/market.ts';
import { game } from '../../lib/state/game.svelte.ts';
import { jumpsFrom } from '../../lib/state/reach.ts';
import { settings } from '../../lib/state/settings.svelte.ts';

export interface HubBook {
  hub: Hub;
  /** Chi vende, dal più economico. */
  sell: Level[];
  /** Chi compra, dal più generoso. */
  buy: Level[];
}

export interface Quote {
  sell?: number;
  buy?: number;
  /** Media dell'ultima settimana rispetto a quella prima. */
  change?: number;
}

/** Il PLEX ha un mercato solo: un unico "hub" valido ovunque. */
const GLOBAL: Hub = { name: t.market.allNewEden, station: 0, system: 0, region: PLEX_REGION };
export const hubsFor = (type: number): Hub[] => (type === PLEX ? [GLOBAL] : HUBS);
const favourite = (type: number): Hub => hubsFor(type).find((h) => h.name === settings.marketHub) ?? hubsFor(type)[0];

function bookOf(hub: Hub, sell: Order[], buy: Order[]): HubBook {
  if (hub === GLOBAL) return { hub, sell: levels(sell, 'sell'), buy: levels(buy, 'buy') };
  const reach = jumpsFrom(game.graph.get(hub.system)!.index);
  return {
    hub,
    sell: levels(sell.filter((o) => o.station === hub.station), 'sell'),
    buy: levels(buy.filter((o) => acceptsAt(o, hub.station, hub.system, reach)), 'buy'),
  };
}

export async function loadBooks(type: number): Promise<HubBook[]> {
  const hubs = hubsFor(type);
  const regions = hubs.map((h) => h.region);
  const [sell, buy] = await Promise.all([ordersFor(regions, [type], 'sell'), ordersFor(regions, [type], 'buy')]);
  return hubs.map((h) => bookOf(h, sell.get(`${h.region}:${type}`)!, buy.get(`${h.region}:${type}`)!));
}

export const loadHistory = (hub: Hub, type: number): Promise<DayPrice[]> => priceHistory(hub.region, type);

/** Prezzi degli oggetti osservati nell'hub preferito. Chi non risponde resta senza prezzo. */
export async function loadQuotes(types: number[]): Promise<Map<number, Quote>> {
  const quotes = await pool(types, 3, async (type): Promise<Quote> => {
    const hub = favourite(type);
    const [sell, buy, history] = await Promise.all([
      regionOrders(hub.region, type, 'sell'), regionOrders(hub.region, type, 'buy'),
      loadHistory(hub, type).catch((): DayPrice[] => []),
    ]);
    const book = bookOf(hub, sell, buy);
    return { sell: book.sell[0]?.price, buy: book.buy[0]?.price, change: weeklyChange(history) };
  });
  return new Map(types.map((type, i) => [type, quotes[i]]));
}

class Market {
  /** Oggetto aperto. Resta aperto passando da una sezione all'altra. */
  item = $state<number | undefined>();
  /** Pezzi da vendere nel calcolatore. */
  quantity = $state<number | null | undefined>();
  /** Pezzi da comprare in «Compra vicino». */
  buying = $state<number | null>(1);
  hub = $derived(this.item === undefined ? HUBS[0] : favourite(this.item));
}

export const market = new Market();

/** Apre un oggetto nel Mercato da qualunque sezione. */
export function openItem(type: number): void {
  market.item = type;
  go('market');
}

export const isWatched = (type: number): boolean => settings.watch.includes(type);
export function toggleWatch(type: number): void {
  settings.watch = isWatched(type) ? settings.watch.filter((id) => id !== type) : [...settings.watch, type];
}
