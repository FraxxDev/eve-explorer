/** Confronta dove vendere: guadagno netto, attesa, distanza e rischio del viaggio. */
import { t } from '../../lib/i18n/index.ts';
import { averagePrices, ordersFor, priceHistory, stationNames } from '../../lib/api/esi.ts';
import { pool } from '../../lib/api/http.ts';
import { HUBS } from '../../lib/config.ts';
import type { StarGraph, StarSystem } from '../../lib/domain/graph.ts';
import { acceptsAt, salesTax, type CargoLine, type DayPrice, type Order } from '../../lib/domain/market.ts';
import type { RoadRules, Ways } from '../../lib/domain/roads.ts';
import { brokerFee, fairBuyers, groupsOf, listingFrom, orderings, planSale, type Fees, type Offer, type SalePlan } from '../../lib/domain/selling.ts';
import { game } from '../../lib/state/game.svelte.ts';
import { intel } from '../../lib/state/intel.svelte.ts';
import { notify } from '../../lib/state/notices.svelte.ts';
import { jumpsFrom } from '../../lib/state/reach.ts';
import { regionsOf, rulesOf, waysFrom } from '../../lib/state/roads.ts';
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

interface Road {
  /** Vuota se con le regole scelte non ci si arriva. */
  path: number[];
  cost: number;
}

/** Strade già controllate, per sistema di partenza e di arrivo, e le regole con cui sono state scelte. */
interface Roads {
  roads: RoadRules;
  ways: ReadonlyMap<number, ReadonlyMap<number, Road>>;
}

/** Dati scaricati una volta: i cursori ricalcolano senza altre richieste. */
export interface Markets extends Roads {
  cargo: CargoLine[];
  origin: number;
  /** Stazioni in lowsec comprese. */
  lowsec: boolean;
  /** Quando sono stati letti i prezzi. */
  at: number;
  list: Market[];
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
/** Quante volte rifare le strade al massimo: le kill appena lette possono spostarle in altre regioni. */
const ROAD_CHECKS = 10;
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

/**
 * Strade tra tutti questi sistemi, le stesse che poi apre la rotta. Fuori dall'highsec servono le kill delle 24 ore di
 * ogni regione attraversata: finché ne manca una si leggono e si rifanno le strade. Le regioni in `failed` non si richiedono.
 */
async function checkedRoads(from: number[], to: number[], failed: Set<number>): Promise<Roads> {
  const { systems } = game.graph;
  for (let round = 0; ; round++) {
    const ways = new Map([...new Set(from)].map((start) => {
      const found = waysFrom(start, 'cargo');
      return [start, new Map(to.map((end): [number, Road] => [end, { path: found.path(end), cost: found.cost(end) }]))];
    }));
    const crossed = [...ways.values()].flatMap((ends) => [...ends.values()].flatMap((road) => road.path));
    const missing = regionsOf(crossed.filter((i) => systems[i].band !== 'high')).filter((r) => !intel.hasRegion(r) && !failed.has(r));
    if (!missing.length || round === ROAD_CHECKS) return { roads: rulesOf('cargo'), ways };
    await Promise.all(missing.map((r) => intel.loadRegion(r).catch(() => failed.add(r))));
  }
}

export async function loadMarkets(cargo: CargoLine[], origin: number, progress: (text: string) => void = () => {}): Promise<Markets> {
  const { graph } = game;
  const { allowLowsecSale: lowsec } = settings;
  await intel.refresh();
  const withHistory = waitDays() > 0;
  const types = cargo.map((c) => c.typeId);
  const nearby = nearbyRegions(graph, waysFrom(origin, 'cargo'));
  const hubRegions = HUBS.map((h) => h.region);
  const reference = await averagePrices();
  const worth = (c: CargoLine) => (reference[c.typeId] ?? 0) * c.quantity;
  const main = [...cargo].sort((a, b) => worth(b) - worth(a)).slice(0, HISTORY_TYPES).map((c) => c.typeId);
  const regions = [...new Set([...hubRegions, ...nearby])];
  const total = regions.length * types.length + (withHistory ? hubRegions.length * main.length : 0);
  let [done, failed] = [0, 0];
  const report = (ok: boolean) => {
    if (!ok) failed++;
    done++;
    if (total > 50) progress(t.sell.search.readingPercent(Math.floor((done / total) * 100)));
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

  const at = Date.now();
  const hubs = HUBS.map((h) => describe(h.region, h.station, graph.get(h.system)!, h.name));
  const candidates = nearby.map((region) => [...localStations(types.flatMap((t) => buy.get(`${region}:${t}`)!))]
    .map(([station, systemId]) => ({ station, system: graph.get(systemId)! }))
    .filter(({ system }) => system && allowed(system))
    .map(({ station, system }) => describe(region, station, system)));
  progress(t.sell.search.checkingRoads);
  const silent = new Set<number>();
  const context: Markets = {
    cargo, origin, lowsec, at, withHistory, failed, list: hubs,
    ...await checkedRoads([origin], [...hubs, ...candidates.flat()].map((m) => m.system.index), silent),
  };
  const locals = candidates.flatMap((markets) => markets
    .map((market) => ({ market, rating: evaluate(context, [market], 0)?.rating ?? -Infinity }))
    .sort((a, b) => b.rating - a.rating)
    .filter((b, i, all) => all.findIndex((other) => other.market.system === b.market.system) === i)
    .slice(0, LOCAL_PER_REGION).map((l) => l.market));
  context.list = [...hubs, ...locals];
  // Anche i tratti da un mercato all'altro: i cursori possono dividere il carico senza un'altra ricerca.
  const places = context.list.map((m) => m.system.index);
  Object.assign(context, await checkedRoads([origin, ...places], places, silent));
  if (silent.size) notify(t.route.failedRegions(silent.size), 'warn');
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

/** Strade da una tappa all'altra, partendo dall'origine. */
const legsOf = ({ origin, ways }: Markets, stops: Market[]): Road[] =>
  stops.map((stop, i) => ways.get(i ? stops[i - 1].system.index : origin)!.get(stop.system.index)!);

/** Guadagno e viaggio visitando i mercati nell'ordine dato. */
function evaluate(context: Markets, stops: Market[], days: number): Buyer | undefined {
  const { graph } = game;
  const legs = legsOf(context, stops).map((road) => road.path);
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
  /** Nessun compratore, e con "solo highsec" qualche mercato non si raggiunge. */
  cutOff?: boolean;
}

export function compareSales(context: Markets): Comparison {
  const days = context.withHistory ? waitDays() : 0;
  const byRating = (a: Buyer, b: Buyer) => b.rating - a.rating;
  const singles = context.list.flatMap((m) => evaluate(context, [m], days) ?? []).filter((b) => b.net > 0).sort(byRating);
  const cutOff = !singles.length && context.roads.style === 'high' && context.list.some((m) => !legsOf(context, [m])[0].path.length);
  if (settings.saleStops < 2 || singles.length < 2) return { buyers: singles, divided: false, cutOff };

  const candidates = singles.slice(0, SPLIT_CANDIDATES).map((b) => context.list.find((m) => m.key === b.key)!);
  const length = (stops: Market[]) => legsOf(context, stops).reduce((sum, road) => sum + road.cost, 0);
  const split = groupsOf(candidates, settings.saleStops).filter((group) => group.length > 1).flatMap((group) => {
    const stops = orderings(group).sort((a, b) => length(a) - length(b))[0];
    const buyer = evaluate(context, stops, days);
    // Una tappa in cui non si vende nulla non serve.
    return buyer && stops.every((s) => buyer.lines.some((l) => l.plan.steps.some((step) => step.market === s.key))) ? [buyer] : [];
  }).sort(byRating)[0];
  if (split && split.rating > singles[0].rating) return { buyers: [split, ...singles], divided: true };
  return { buyers: singles, divided: false, rejected: split };
}

function nearbyRegions(graph: StarGraph, ways: Ways): number[] {
  const hubRegions = new Set(HUBS.map((h) => h.region));
  const found = new Set<number>();
  const byDistance = graph.systems.filter((s) => s.stations && allowed(s)).map((s) => ({ s, cost: ways.cost(s.index) }))
    .filter(({ cost }) => Number.isFinite(cost)).sort((a, b) => a.cost - b.cost);
  for (const { s } of byDistance) {
    if (!hubRegions.has(s.regionId)) found.add(s.regionId);
    if (found.size >= LOCAL_REGIONS) break;
  }
  return [...found];
}

function localStations(orders: Order[]): Map<number, number> {
  return new Map(orders.filter((o) => isNpcStation(o.station)).map((o) => [o.station, o.systemId]));
}
