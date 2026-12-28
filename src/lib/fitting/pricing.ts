/** Costo di un fit in ciascun hub, dagli ordini di vendita reali. */
import type { Fit } from '@eveshipfit/dogma-engine';
import { ordersFor } from '../api/esi.ts';
import { HUBS, type Hub } from '../config.ts';
import type { Order } from '../domain/market.ts';

export interface HubQuote {
  hub: Hub;
  total: number;
  /** Prezzo totale per tipo di oggetto. */
  lines: Map<number, number>;
  missing: number[];
}

/** Tutto ciò che serve per montare il fit, nave compresa. `loadOf` dice quante cariche entrano in un modulo. */
export function shoppingList(fit: Fit, loadOf: (moduleId: number, chargeId: number) => number): Map<number, number> {
  const list = new Map([[fit.ship.type_id, 1]]);
  const add = (id: number, quantity: number) => list.set(id, (list.get(id) ?? 0) + quantity);
  for (const item of fit.items) {
    add(item.type_id, item.quantity ?? 1);
    if (item.charge) add(item.charge.type_id, loadOf(item.type_id, item.charge.type_id));
  }
  return list;
}

/** Costo per comprare `quantity` pezzi partendo dai più economici. */
export function costOf(orders: Order[], quantity: number): number | undefined {
  let left = quantity;
  let total = 0;
  for (const o of [...orders].sort((a, b) => a.price - b.price)) {
    const amount = Math.min(left, o.volume);
    total += amount * o.price;
    left -= amount;
    if (left <= 0) return total;
  }
  return undefined;
}

export async function quoteList(list: Map<number, number>): Promise<HubQuote[]> {
  const orders = await ordersFor(HUBS.map((h) => h.region), [...list.keys()], 'sell');
  return HUBS.map((hub) => {
    const quote: HubQuote = { hub, total: 0, lines: new Map(), missing: [] };
    for (const [type, quantity] of list) {
      const local = orders.get(`${hub.region}:${type}`)!.filter((o) => o.station === hub.station);
      const cost = costOf(local, quantity);
      if (cost === undefined) quote.missing.push(type);
      else {
        quote.lines.set(type, cost);
        quote.total += cost;
      }
    }
    return quote;
  }).sort((a, b) => a.missing.length - b.missing.length || a.total - b.total);
}

/** Il più economico tra oggetti equivalenti, in qualsiasi hub. */
export async function cheapest(types: number[]): Promise<number | undefined> {
  const orders = await ordersFor(HUBS.map((h) => h.region), types, 'sell');
  let best: { type: number; price: number } | undefined;
  for (const hub of HUBS) {
    for (const type of types) {
      const price = costOf(orders.get(`${hub.region}:${type}`)!.filter((o) => o.station === hub.station), 1);
      if (price !== undefined && (!best || price < best.price)) best = { type, price };
    }
  }
  return best?.type;
}
