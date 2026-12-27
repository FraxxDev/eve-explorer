/** Dove comprare: per ogni stazione raggiungibile, quanto costa la quantità voluta. */
import type { Order } from './market.ts';

export interface Seller {
  station: number;
  systemId: number;
  jumps: number;
  /** Pezzi che si riescono a comprare qui, al massimo quelli voluti. */
  pieces: number;
  cost: number;
  /** Prezzo più basso, per il primo pezzo. */
  from: number;
}

/** Compra dai più economici, saltando chi non vende così pochi pezzi alla volta. */
export function fill(orders: Order[], quantity: number): { pieces: number; cost: number } {
  let [left, cost] = [quantity, 0];
  for (const o of [...orders].sort((a, b) => a.price - b.price)) {
    const take = Math.min(left, o.volume);
    if (take <= 0 || take < o.minVolume) continue;
    left -= take;
    cost += take * o.price;
  }
  return { pieces: quantity - left, cost };
}

/** Stazioni entro `maxJumps`: prima chi ha tutti i pezzi, dal totale più basso; poi gli altri, da chi ne ha di più. */
export function sellersNear(orders: Order[], quantity: number, jumpsTo: (systemId: number) => number, maxJumps: number): Seller[] {
  const byStation = new Map<number, Order[]>();
  for (const o of orders) {
    if (jumpsTo(o.systemId) > maxJumps) continue;
    const list = byStation.get(o.station);
    if (list) list.push(o);
    else byStation.set(o.station, [o]);
  }
  const sellers = [...byStation].flatMap(([station, list]): Seller[] => {
    const { pieces, cost } = fill(list, quantity);
    return pieces ? [{ station, systemId: list[0].systemId, jumps: jumpsTo(list[0].systemId), pieces, cost, from: Math.min(...list.map((o) => o.price)) }] : [];
  });
  return sellers.sort((a, b) => b.pieces - a.pieces || a.cost - b.cost || a.jumps - b.jumps);
}
