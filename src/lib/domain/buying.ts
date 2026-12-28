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
  /** Salti dalla fermata precedente; per la prima, dalla partenza. */
  jumps: number;
  lines: { typeId: number; pieces: number; cost: number }[];
  cost: number;
}

export interface CartPlan {
  /** Nell'ordine in cui conviene visitarle. */
  stops: CartStop[];
  cost: number;
  /** Salti in tutto, dalla partenza all'ultima fermata. */
  jumps: number;
  /** Quanta parte del carrello si trova: 1 per ogni riga completa. */
  found: number;
  missing: CartLine[];
  /** Il più conveniente contando prezzo e strada, tra quelli che trovano più roba. */
  best: boolean;
}

export interface CartTrip {
  from: number;
  /** Salti tra due sistemi, Infinity se non ci si arriva. */
  hops: (a: number, b: number) => number;
  /** Salti dalla partenza a ogni stazione. */
  maxJumps: number;
  maxStops: number;
  /** ISK che deve far risparmiare ogni salto in più; con 0 conta solo il prezzo. */
  jumpCost: number;
}

/** Stazioni provate, e piani tenuti a ogni fermata in più: provarle tutte insieme sarebbe troppo lento. */
const CANDIDATES = 60;
const KEPT = 12;
/** Attraccare e comprare in una fermata in più porta via circa il tempo di un salto. Scelto a mano, non misurato. */
const STOP_JUMPS = 1;
/** Un piano che rinuncia a qualcosa per fare meno strada deve trovare almeno questa parte del carrello. Scelto a mano. */
const MOST = 0.7;
const TINY = 1e-9;

/** I soli ordini che possono servire per comprare `quantity` pezzi in una stazione, dal più economico. */
function useful(orders: Order[], quantity: number): Order[] {
  const sorted = orders.toSorted((a, b) => a.price - b.price);
  let sure = 0;
  const end = sorted.findIndex((o) => (sure += o.minVolume > 1 ? 0 : o.volume) >= quantity);
  return end < 0 ? sorted : sorted.slice(0, end + 1);
}

/**
 * Dove comprare tutto il carrello, in una fermata o più. Trovare tutta la roba conta più di ogni altra cosa; poi
 * prezzo e strada pesano insieme, quindi una fermata in più si propone solo se il risparmio vale i salti in più.
 * Se per poca roba di poco valore si va molto più lontano, c'è anche il piano che ci rinuncia.
 */
export function planCart(lines: CartLine[], ordersOf: (typeId: number) => Order[], { from, hops, maxJumps, maxStops, jumpCost }: CartTrip): CartPlan[] {
  const wanted = lines.filter((l) => l.quantity > 0);
  const systems = new Map<number, number>();
  const books = wanted.map(({ typeId, quantity }) => {
    const byStation = new Map<number, Order[]>();
    for (const o of ordersOf(typeId)) {
      if (hops(from, o.systemId) > maxJumps) continue;
      systems.set(o.station, o.systemId);
      const list = byStation.get(o.station);
      if (list) list.push(o);
      else byStation.set(o.station, [o]);
    }
    for (const [station, orders] of byStation) byStation.set(station, useful(orders, quantity));
    return byStation;
  });

  /** Prezzo più il viaggio, tradotto in ISK. */
  const weight = (p: CartPlan) => p.cost + (p.jumps + (p.stops.length - 1) * STOP_JUMPS) * jumpCost;
  const better = (a: CartPlan, b: CartPlan) => (Math.abs(a.found - b.found) > TINY ? b.found - a.found : weight(a) - weight(b)) || a.jumps - b.jumps;

  const visit = (stations: number[]): CartPlan | undefined => {
    const order = shortestRound(stations.map((station) => ({ station, systemId: systems.get(station)! })), from, hops);
    const stops = order.map((s, i): CartStop => ({ ...s, jumps: hops(i ? order[i - 1].systemId : from, s.systemId), lines: [], cost: 0 }));
    const jumps = stops.reduce((sum, s) => sum + s.jumps, 0);
    if (!Number.isFinite(jumps)) return undefined;
    const missing: CartLine[] = [];
    let [found, cost] = [0, 0];
    wanted.forEach(({ typeId, quantity }, i) => {
      let left = quantity;
      const offers = stops.flatMap((stop) => (books[i].get(stop.station) ?? []).map((order) => ({ order, stop })));
      if (stops.length > 1) offers.sort((a, b) => a.order.price - b.order.price);
      for (const { order, stop } of offers) {
        if (left <= 0) break;
        const take = Math.min(left, order.volume);
        if (take <= 0 || take < order.minVolume) continue;
        left -= take;
        const paid = take * order.price;
        cost += paid;
        stop.cost += paid;
        const line = stop.lines.find((l) => l.typeId === typeId);
        if (line) [line.pieces, line.cost] = [line.pieces + take, line.cost + paid];
        else stop.lines.push({ typeId, pieces: take, cost: paid });
      }
      found += (quantity - left) / quantity;
      if (left) missing.push({ typeId, quantity: left });
    });
    // Una fermata in cui non si compra niente non serve.
    return stops.every((s) => s.lines.length) ? { stops, cost, jumps, found, missing, best: false } : undefined;
  };

  const single = [...systems.keys()].flatMap((station) => visit([station]) ?? []).sort(better);
  if (!single.length) return [];
  // Oltre alle migliori da sole, chi ha il prezzo più basso per una riga, contando o no la strada: può valere una fermata.
  const cheapest = books.flatMap((book, i) => {
    const sellers = [...book].map(([station, orders]) => ({ station, price: orders[0].price * wanted[i].quantity, travel: hops(from, systems.get(station)!) * jumpCost }));
    if (!sellers.length) return [];
    const lowest = sellers.reduce((a, b) => (b.price < a.price ? b : a));
    const handy = sellers.reduce((a, b) => (b.price + b.travel < a.price + a.travel ? b : a));
    return [lowest.station, handy.station];
  });
  const candidates = [...new Set([...single.slice(0, CANDIDATES / 2).map((p) => p.stops[0].station), ...cheapest])].slice(0, CANDIDATES);

  const tried = [...single];
  let best = single[0];
  const plans = [best];
  let kept = candidates.flatMap((station) => visit([station]) ?? []).sort(better).slice(0, KEPT);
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
    }).sort(better);
    if (!kept.length) break;
    tried.push(...kept);
    kept = kept.slice(0, KEPT);
    const [next] = kept;
    if (next.found > best.found + TINY || (next.found > best.found - TINY && weight(next) < weight(best))) plans.push((best = next));
  }

  // Ciò che manca a un piano vale quanto lo si paga in quello migliore.
  const paid = new Map(wanted.map(({ typeId }) => {
    const bought = best.stops.flatMap((s) => s.lines).filter((l) => l.typeId === typeId);
    return [typeId, bought.reduce((sum, l) => sum + l.cost, 0) / (bought.reduce((sum, l) => sum + l.pieces, 0) || 1)];
  }));
  const givenUp = (p: CartPlan) => p.missing.reduce((sum, m) => sum + m.quantity * paid.get(m.typeId)!, 0);
  const total = (p: CartPlan) => weight(p) + givenUp(p);
  const light = tried.filter((p) => p.jumps < best.jumps && p.found < best.found - TINY && p.found >= best.found * MOST)
    .reduce<CartPlan>((a, b) => (total(b) < total(a) ? b : a), best);
  if (!plans.includes(light)) plans.push(light);

  // Un piano battuto da quello migliore sia nel prezzo sia nella strada non è una scelta.
  return plans.filter((p) => p === best || p.jumps < best.jumps || p.cost + givenUp(p) < best.cost + givenUp(best) || (p.stops.length < best.stops.length && p.jumps === best.jumps))
    .map((p) => ({ ...p, best: p === best }))
    .sort((a, b) => a.stops.length - b.stops.length || a.jumps - b.jumps);
}

/** Mette le fermate nell'ordine con meno salti in tutto, partendo da `from`. `hops` conta i salti tra due sistemi. */
export function shortestRound<T extends { systemId: number }>(stops: T[], from: number, hops: (a: number, b: number) => number): T[] {
  const length = (order: T[]) => order.reduce((sum, s, i) => sum + hops(i ? order[i - 1].systemId : from, s.systemId), 0);
  return orderings(stops).reduce((best, order) => (length(order) < length(best) ? order : best));
}
