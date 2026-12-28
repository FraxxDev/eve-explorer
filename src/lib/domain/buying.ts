/** Dove comprare: un oggetto solo, o tutto un carrello in una o più fermate. */
import type { Order } from './market.ts';
import { orderings } from './selling.ts';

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

export interface CartLine {
  typeId: number;
  quantity: number;
}

export interface CartStop {
  station: number;
  systemId: number;
  jumps: number;
  lines: { typeId: number; pieces: number; cost: number }[];
  cost: number;
}

export interface CartPlan {
  stops: CartStop[];
  cost: number;
  /** Quanta parte del carrello si trova: 1 per ogni riga completa. */
  found: number;
  missing: CartLine[];
}

/** Stazioni provate, e piani tenuti a ogni fermata in più: provarle tutte insieme sarebbe troppo lento. */
const CANDIDATES = 60;
const KEPT = 12;

/** Prima chi trova più roba, poi il totale più basso, poi le stazioni più vicine. */
const betterPlan = (a: CartPlan, b: CartPlan): number =>
  (Math.abs(a.found - b.found) > 1e-9 ? b.found - a.found : a.cost - b.cost) || distance(a) - distance(b);
const distance = (plan: CartPlan): number => plan.stops.reduce((sum, s) => sum + s.jumps, 0);

/**
 * Dove comprare tutto il carrello: il piano migliore con una fermata, con due e così via fino a `maxStops`.
 * Un piano con più fermate compare solo se trova più roba o costa meno di quello prima.
 */
export function planCart(lines: CartLine[], ordersOf: (typeId: number) => Order[], jumpsTo: (systemId: number) => number, maxJumps: number, maxStops: number): CartPlan[] {
  const wanted = lines.filter((l) => l.quantity > 0);
  const systems = new Map<number, number>();
  const books = wanted.map(({ typeId }) => {
    const byStation = new Map<number, Order[]>();
    for (const o of ordersOf(typeId)) {
      if (jumpsTo(o.systemId) > maxJumps) continue;
      systems.set(o.station, o.systemId);
      const list = byStation.get(o.station);
      if (list) list.push(o);
      else byStation.set(o.station, [o]);
    }
    return byStation;
  });

  const visit = (stations: number[]): CartPlan | undefined => {
    const stops = stations.map((station): CartStop => ({ station, systemId: systems.get(station)!, jumps: jumpsTo(systems.get(station)!), lines: [], cost: 0 }));
    const missing: CartLine[] = [];
    let [found, cost] = [0, 0];
    wanted.forEach(({ typeId, quantity }, i) => {
      let left = quantity;
      const offers = stations.flatMap((station, at) => (books[i].get(station) ?? []).map((order) => ({ order, at }))).sort((a, b) => a.order.price - b.order.price);
      for (const { order, at } of offers) {
        const take = Math.min(left, order.volume);
        if (take <= 0 || take < order.minVolume) continue;
        left -= take;
        const paid = take * order.price;
        cost += paid;
        stops[at].cost += paid;
        const line = stops[at].lines.find((l) => l.typeId === typeId);
        if (line) [line.pieces, line.cost] = [line.pieces + take, line.cost + paid];
        else stops[at].lines.push({ typeId, pieces: take, cost: paid });
      }
      found += (quantity - left) / quantity;
      if (left) missing.push({ typeId, quantity: left });
    });
    // Una fermata in cui non si compra niente non serve.
    return stops.every((s) => s.lines.length) ? { stops, cost, found, missing } : undefined;
  };

  const single = [...systems.keys()].flatMap((station) => visit([station]) ?? []).sort(betterPlan);
  if (!single.length) return [];
  // Oltre alle migliori da sole, chi ha il prezzo più basso per una riga: può valere una fermata.
  const cheapest = books.flatMap((book) => {
    const best = [...book].map(([station, orders]) => ({ station, price: Math.min(...orders.map((o) => o.price)) })).sort((a, b) => a.price - b.price);
    return best.slice(0, 2).map((s) => s.station);
  });
  const candidates = [...new Set([...single.slice(0, CANDIDATES / 2).map((p) => p.stops[0].station), ...cheapest])].slice(0, CANDIDATES);

  const plans = [single[0]];
  let kept = candidates.flatMap((station) => visit([station]) ?? []).sort(betterPlan).slice(0, KEPT);
  for (let size = 2; size <= maxStops; size++) {
    const seen = new Set<string>();
    kept = kept.flatMap((plan) => {
      const before = plan.stops.map((s) => s.station);
      return candidates.flatMap((station) => {
        const stations = [...before, station].sort((a, b) => a - b);
        const key = stations.join();
        if (before.includes(station) || seen.has(key)) return [];
        seen.add(key);
        return visit(stations) ?? [];
      });
    }).sort(betterPlan).slice(0, KEPT);
    if (!kept.length) break;
    const last = plans[plans.length - 1];
    if (kept[0].found > last.found + 1e-9 || kept[0].cost < last.cost) plans.push(kept[0]);
  }
  return plans;
}

/** Mette le fermate nell'ordine con meno salti in tutto, partendo da `from`. `hops` conta i salti tra due sistemi. */
export function shortestRound<T extends { systemId: number }>(stops: T[], from: number, hops: (a: number, b: number) => number): T[] {
  const length = (order: T[]) => order.reduce((sum, s, i) => sum + hops(i ? order[i - 1].systemId : from, s.systemId), 0);
  return orderings(stops).reduce((best, order) => (length(order) < length(best) ? order : best));
}
