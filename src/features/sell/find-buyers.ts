/** Confronta dove vendere: guadagno netto, attesa, distanza e rischio del viaggio. */
import { t } from '../../lib/i18n/index.ts';
import { averagePrices, ordersFor, priceHistory, stationNames } from '../../lib/api/esi.ts';
import { pool } from '../../lib/api/http.ts';
import { HUBS } from '../../lib/config.ts';
import { StarGraph, type PathTree, type StarSystem } from '../../lib/domain/graph.ts';
import { acceptsAt, salesTax, type CargoLine, type DayPrice, type Order } from '../../lib/domain/market.ts';
import { roadCost, type RoadStyle } from '../../lib/domain/planner.ts';
import { brokerFee, fairBuyers, groupsOf, listingFrom, orderings, planSale, type Fees, type Offer, type SalePlan } from '../../lib/domain/selling.ts';
import { game } from '../../lib/state/game.svelte.ts';
import { intel } from '../../lib/state/intel.svelte.ts';
import { jumpsFrom } from '../../lib/state/reach.ts';
import { settings } from '../../lib/state/settings.svelte.ts';

/** Stazione in cui vendere. */
export interface Stop {
  key: string;
  name: string;
  station: string;
  system: StarSystem;
  isHub: boolean;
}

interface Market extends Stop {
  offers: Map<number, Offer>;
  /** Qualcuno compra, ma solo a prezzi da trappola. */
  lowball: Set<number>;
}

/** Dati scaricati una volta: i cursori ricalcolano senza altre richieste. */
export interface Markets {
  cargo: CargoLine[];
  origin: number;
  /** Stazioni in lowsec comprese. */
  lowsec: boolean;
  /** Tipo di strada usato per contare i salti. */
  roads: RoadStyle;
  /** Quando sono stati letti i prezzi. */
  at: number;
  list: Market[];
  tree: PathTree;
  /** Vero se contiene lo storico, necessario per stimare gli ordini. */
  withHistory: boolean;
  /** Richieste a cui CCP non ha risposto: per quegli oggetti il confronto è incompleto. */
  failed: number;
}

export interface SoldLine extends CargoLine {
  plan: SalePlan;
  lowball: boolean;
}

export interface Buyer {
  key: string;
  stops: Stop[];
  net: number;
  /** Guadagno vendendo tutto subito, per confronto. */
  instant: number;
  days: number;
  jumps: number;
  worst: number;
  lines: SoldLine[];
  rating: number;
}

const LOCAL_REGIONS = 3;
const LOCAL_PER_REGION = 2;
/** Valore del tempo speso per ogni salto: circa 30 M l'ora, contando un minuto a salto. */
const ISK_PER_JUMP = 500_000;
/** CCP accetta 100 richieste di storico al minuto: si stimano gli ordini solo per il carico che conta. */
const HISTORY_TYPES = 12;
/** Mercati considerati per dividere il carico. */
const SPLIT_CANDIDATES = 7;
const isNpcStation = (id: number) => id >= 60_000_000 && id < 64_000_000;

/** Giorni di attesa scelti con il cursore. */
export const WAITS = [
  { days: 0, label: t.sell.waits.none }, { days: 1, label: t.sell.waits.day }, { days: 3, label: t.sell.waits.threeDays },
  { days: 7, label: t.sell.waits.week }, { days: 14, label: t.sell.waits.twoWeeks }, { days: 30, label: t.sell.waits.month },
];
export const waitDays = (): number => WAITS[settings.saleWait]?.days ?? 0;

const allowed = (s: StarSystem) => s.band === 'high' || (settings.allowLowsecSale && s.band === 'low');
const feesNow = (): Fees => ({ tax: salesTax(settings.accounting), broker: brokerFee(settings.broker) });

function travelTree(from: number): PathTree {
  const { graph } = game;
  const avoid = new Set(settings.avoid.flatMap((id) => graph.get(id)?.index ?? []));
  return graph.explore(from, { costOf: (i) => (avoid.has(i) ? Infinity : roadCost(settings.roads, intel.scoreOf(i), graph.systems[i].band)) });
}

/** Strade verso gli hub, contando le kill delle 24 ore dove si passa fuori dall'highsec. */
async function safeTree(origin: number): Promise<PathTree> {
  const { graph } = game;
  const tree = travelTree(origin);
  const risky = HUBS.flatMap((h) => StarGraph.trace(tree, graph.get(h.system)!.index)).map((i) => graph.systems[i]).filter((s) => s.band !== 'high');
  const missing = [...new Set(risky.map((s) => s.regionId))].filter((r) => !intel.hasRegion(r));
  if (!missing.length) return tree;
  await Promise.all(missing.map((r) => intel.loadRegion(r).catch(() => undefined)));
  return travelTree(origin);
}

export async function loadMarkets(cargo: CargoLine[], origin: number, progress: (done: number, total: number) => void = () => {}): Promise<Markets> {
  const { graph } = game;
  const { allowLowsecSale: lowsec, roads } = settings;
  await intel.refresh();
  const tree = await safeTree(origin);
  const withHistory = waitDays() > 0;
  const types = cargo.map((c) => c.typeId);
  const nearby = nearbyRegions(graph, tree);
  const hubRegions = HUBS.map((h) => h.region);
  const reference = await averagePrices();
  const worth = (c: CargoLine) => (reference[c.typeId] ?? 0) * c.quantity;
  const main = [...cargo].sort((a, b) => worth(b) - worth(a)).slice(0, HISTORY_TYPES).map((c) => c.typeId);
  const regions = [...new Set([...hubRegions, ...nearby])];
  const total = regions.length * types.length + (withHistory ? hubRegions.length * main.length : 0);
  let [done, failed] = [0, 0];
  const report = (ok: boolean) => {
    if (!ok) failed++;
    progress(++done, total);
  };
  const [buy, sell, histories] = await Promise.all([
    ordersFor(regions, types, 'buy', report),
    withHistory ? ordersFor(hubRegions, main, 'sell', report) : new Map<string, Order[]>(),
    withHistory ? loadHistories(hubRegions, main) : new Map<string, DayPrice[]>(),
  ]);

  if (failed === total) throw new Error(t.sell.search.noAnswer);

  const describe = (region: number, station: number, system: StarSystem, hubName?: string): Market => {
    const reach = jumpsFrom(system.index);
    const market: Market = { key: String(station), name: hubName ?? system.name, station: '', system, isHub: !!hubName, offers: new Map(), lowball: new Set() };
    for (const type of types) {
      const usable = buy.get(`${region}:${type}`)!.filter((o) => acceptsAt(o, station, system.id, reach));
      const buyers = fairBuyers(usable, reference[type] ?? 0);
      if (usable.length && !buyers.length) market.lowball.add(type);
      const history = hubName ? histories.get(`${region}:${type}`) : undefined;
      const asks = (sell.get(`${region}:${type}`) ?? []).filter((o) => o.station === station).map((o) => o.price);
      market.offers.set(type, { market: market.key, buyers, listing: history && listingFrom(history, asks.length ? Math.min(...asks) : undefined, Date.now()) });
    }
    return market;
  };

  const context: Markets = { cargo, origin, lowsec, roads, at: Date.now(), tree, withHistory, failed, list: [] };
  const hubs = HUBS.map((h) => describe(h.region, h.station, graph.get(h.system)!, h.name));
  const locals = nearby.flatMap((region) => {
    const stations = localStations(types.flatMap((t) => buy.get(`${region}:${t}`)!));
    return [...stations].map(([station, systemId]) => ({ station, system: graph.get(systemId)! }))
      .filter(({ system }) => system && allowed(system))
      .map(({ station, system }) => ({ market: describe(region, station, system), system }))
      .map(({ market, system }) => ({ market, system, rating: evaluate(context, [market], [tree], 0)?.rating ?? -Infinity }))
      .sort((a, b) => b.rating - a.rating)
      .filter((b, i, all) => all.findIndex((other) => other.system === b.system) === i)
      .slice(0, LOCAL_PER_REGION).map((l) => l.market);
  });
  context.list = [...hubs, ...locals];
  // Il nome della stazione è un aiuto: se manca, il confronto resta valido.
  const names = await stationNames(context.list.map((m) => Number(m.key))).catch(() => ({} as Record<number, string>));
  for (const market of context.list) market.station = names[Number(market.key)] ?? '';
  return context;
}

/** Senza storico un mercato resta valido per la vendita immediata. */
async function loadHistories(regions: number[], types: number[]): Promise<Map<string, DayPrice[]>> {
  const keys = regions.flatMap((region) => types.map((type) => ({ region, type })));
  const lists = await pool(keys, 4, ({ region, type }) => priceHistory(region, type).catch((): DayPrice[] => []));
  return new Map(keys.map(({ region, type }, i) => [`${region}:${type}`, lists[i]]));
}

/** Guadagno e viaggio visitando i mercati nell'ordine dato; `trees[i]` parte da dove ci si trova prima della tappa i. */
function evaluate(context: Markets, stops: Market[], trees: PathTree[], days: number): Buyer | undefined {
  const { graph } = game;
  const legs = stops.map((stop, i) => StarGraph.trace(trees[i], stop.system.index));
  if (legs.some((leg) => !leg.length)) return undefined;
  const fees = feesNow();
  const plans = (wait: number) => context.cargo.map((line): SoldLine => {
    const offers = stops.flatMap((s) => s.offers.get(line.typeId) ?? []);
    return { ...line, plan: planSale(line.quantity, offers, fees, wait), lowball: stops.some((s) => s.lowball.has(line.typeId)) };
  });
  const total = (lines: SoldLine[]) => lines.reduce((sum, l) => sum + l.plan.net, 0);
  const lines = plans(days);
  const net = total(lines);
  // Come per le rotte, in highsec il rischio non conta: ci si muore di rado.
  const worst = Math.min(100, ...legs.flatMap((leg) => leg.slice(1)).filter((i) => graph.systems[i].band !== 'high').map(intel.scoreOf));
  const jumps = legs.reduce((sum, leg) => sum + leg.length - 1, 0);
  return {
    key: stops.map((s) => s.key).join('+'), stops, net, instant: days ? total(plans(0)) : net, jumps, worst, lines,
    days: Math.max(0, ...lines.flatMap((l) => l.plan.steps.map((s) => s.days))),
    rating: net * Math.sqrt(worst / 100) - jumps * ISK_PER_JUMP,
  };
}

export interface Comparison {
  /** Ogni mercato da solo e, se conviene, il miglior giro che divide il carico. Dal più consigliato. */
  buyers: Buyer[];
  /** Vero se in cima c'è un giro che divide il carico. */
  divided: boolean;
  /** Il miglior giro diviso, quando non conviene: serve a spiegare perché manca. */
  rejected?: Buyer;
}

export function compareSales(context: Markets): Comparison {
  const days = context.withHistory ? waitDays() : 0;
  const byRating = (a: Buyer, b: Buyer) => b.rating - a.rating;
  const singles = context.list.flatMap((m) => evaluate(context, [m], [context.tree], days) ?? []).filter((b) => b.net > 0).sort(byRating);
  if (settings.saleStops < 2 || singles.length < 2) return { buyers: singles, divided: false };

  const candidates = singles.slice(0, SPLIT_CANDIDATES).map((b) => context.list.find((m) => m.key === b.key)!);
  const trees = new Map(candidates.map((m) => [m, travelTree(m.system.index)]));
  const treesFor = (stops: Market[]) => [context.tree, ...stops.slice(0, -1).map((s) => trees.get(s)!)];
  const length = (stops: Market[]) => treesFor(stops).reduce((sum, tree, i) => sum + tree.cost[stops[i].system.index], 0);
  const split = groupsOf(candidates, settings.saleStops).filter((group) => group.length > 1).flatMap((group) => {
    const stops = orderings(group).sort((a, b) => length(a) - length(b))[0];
    const buyer = evaluate(context, stops, treesFor(stops), days);
    // Una tappa in cui non si vende nulla non serve.
    return buyer && stops.every((s) => buyer.lines.some((l) => l.plan.steps.some((step) => step.market === s.key))) ? [buyer] : [];
  }).sort(byRating)[0];
  if (split && split.rating > singles[0].rating) return { buyers: [split, ...singles], divided: true };
  return { buyers: singles, divided: false, rejected: split };
}

function nearbyRegions(graph: StarGraph, tree: PathTree): number[] {
  const hubRegions = new Set(HUBS.map((h) => h.region));
  const found = new Set<number>();
  const byDistance = graph.systems.filter((s) => s.stations && allowed(s) && Number.isFinite(tree.cost[s.index])).sort((a, b) => tree.cost[a.index] - tree.cost[b.index]);
  for (const s of byDistance) {
    if (!hubRegions.has(s.regionId)) found.add(s.regionId);
    if (found.size >= LOCAL_REGIONS) break;
  }
  return [...found];
}

function localStations(orders: Order[]): Map<number, number> {
  return new Map(orders.filter((o) => isNpcStation(o.station)).map((o) => [o.station, o.systemId]));
}
