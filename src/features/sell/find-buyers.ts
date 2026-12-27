/** Confronta dove vendere il cargo: guadagno netto, distanza e rischio del viaggio. */
import { averagePrices, ordersFor, stationNames } from '../../lib/api/esi.ts';
import { HUBS } from '../../lib/config.ts';
import { StarGraph, type PathTree, type StarSystem } from '../../lib/domain/graph.ts';
import { acceptsAt, isLowball, salesTax, sellInto, type CargoLine, type Order } from '../../lib/domain/market.ts';
import { travelCost } from '../../lib/domain/planner.ts';
import { game } from '../../lib/state/game.svelte.ts';
import { intel } from '../../lib/state/intel.svelte.ts';
import { settings } from '../../lib/state/settings.svelte.ts';

export interface SoldLine extends CargoLine {
  total: number;
  sold: number;
  /** Offerta troppo bassa: meglio non vendere qui. */
  lowball: boolean;
}

export interface Buyer {
  key: string;
  name: string;
  station: string;
  system: StarSystem;
  isHub: boolean;
  net: number;
  jumps: number;
  worst: number;
  path: number[];
  lines: SoldLine[];
  rating: number;
}

const LOCAL_REGIONS = 3;
const LOCAL_PER_REGION = 2;
/** Valore indicativo del tempo speso per ogni salto. */
const ISK_PER_JUMP = 100_000;
const isNpcStation = (id: number) => id >= 60_000_000 && id < 64_000_000;

export async function findBuyers(cargo: CargoLine[], origin: number): Promise<Buyer[]> {
  const { graph } = game;
  await intel.refresh();
  const avoid = new Set(settings.avoid.flatMap((id) => graph.get(id)?.index ?? []));
  const tree = graph.explore(origin, { costOf: (i) => (avoid.has(i) ? Infinity : travelCost(intel.scoreOf(i))) });

  const nearby = nearbyRegions(graph, tree);
  const regions = [...new Set([...HUBS.map((h) => h.region), ...nearby])];
  const [orders, reference] = await Promise.all([ordersFor(regions, cargo.map((c) => c.typeId), 'buy'), averagePrices()]);

  const evaluate = (region: number, station: number, system: StarSystem, hubName?: string): Buyer | undefined => {
    const path = StarGraph.trace(tree, system.index);
    if (!path.length) return undefined;
    const reach = rangeFrom(graph, system.index);
    const lines = cargo.map((line): SoldLine => {
      const usable = orders.get(`${region}:${line.typeId}`)!.filter((o) => acceptsAt(o, station, system.id, reach));
      const fair = usable.filter((o) => !isLowball(o.price, reference[line.typeId] ?? 0));
      const sale = sellInto(fair, line.quantity);
      return { ...line, total: sale.total, sold: sale.sold, lowball: usable.length > 0 && !fair.length };
    });
    const net = lines.reduce((sum, l) => sum + l.total, 0) * (1 - salesTax(settings.accounting));
    const worst = Math.min(100, ...path.slice(1).map(intel.scoreOf));
    const jumps = path.length - 1;
    const rating = net * Math.sqrt(worst / 100) - jumps * ISK_PER_JUMP;
    return { key: String(station), name: hubName ?? system.name, station: '', system, isHub: !!hubName, net, jumps, worst, path, lines, rating };
  };

  const hubs = HUBS.map((h) => evaluate(h.region, h.station, graph.get(h.system)!, h.name));
  const locals = nearby.flatMap((region) => {
    const stations = localStations(cargo.flatMap((c) => orders.get(`${region}:${c.typeId}`)!));
    return [...stations].map(([station, systemId]) => ({ station, system: graph.get(systemId)! }))
      .filter(({ system }) => system && allowed(system))
      .map(({ station, system }) => evaluate(region, station, system))
      .filter((b) => b !== undefined)
      .sort((a, b) => b.rating - a.rating)
      .filter((b, i, all) => all.findIndex((other) => other.system === b.system) === i)
      .slice(0, LOCAL_PER_REGION);
  });
  const buyers = [...hubs, ...locals].filter((b) => b !== undefined).filter((b) => b.net > 0).sort((a, b) => b.rating - a.rating);
  // Il nome della stazione è un aiuto: se manca, il confronto resta valido.
  const names = buyers.length ? await stationNames(buyers.map((b) => Number(b.key))).catch(() => ({} as Record<number, string>)) : {};
  return buyers.map((b) => ({ ...b, station: names[Number(b.key)] ?? '' }));
}

const allowed = (s: StarSystem) => s.band === 'high' || (settings.allowLowsecSale && s.band === 'low');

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

const trees = new Map<number, PathTree>();
/** Salti reali da un sistema, per il raggio degli ordini d'acquisto. */
function rangeFrom(graph: StarGraph, index: number): (systemId: number) => number {
  let tree = trees.get(index);
  if (!tree) trees.set(index, (tree = graph.explore(index, { maxHops: 40 })));
  return (systemId) => {
    const target = graph.get(systemId);
    const hops = target ? tree.hops[target.index] : -1;
    return hops < 0 ? Infinity : hops;
  };
}
