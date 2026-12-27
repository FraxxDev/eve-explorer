/** Cerca i giri nullsec più tranquilli partendo da un sistema. */
import { RELIC_VALUE } from '../data/pirates.ts';
import { StarGraph, type Wormhole } from './graph.ts';

export interface PlannerOptions {
  start: number;
  maxJumps: number;
  /** Quanti sistemi nullsec visitare nel giro. */
  stops: number;
  minScore: number;
  avoid: Set<number>;
  wormholes: Wormhole[];
  /** Quante proposte restituire, ciascuna in una zona diversa. */
  proposals?: number;
}

export interface Tour {
  /** Percorso completo, sistemi attraversati compresi. */
  path: number[];
  /** Sistemi nullsec da scansionare, in ordine. */
  stops: number[];
  entry: number;
  travelJumps: number;
  averageScore: number;
  /** Punteggio più basso incontrato lungo il percorso. */
  worst: number;
  rating: number;
  region: string;
  pirate: string;
}

type ScoreOf = (index: number) => number;

/** Un sistema rischioso "costa" come una deviazione di più salti. */
export function travelCost(score: number): number {
  const danger = (100 - score) / 100;
  return 1 + 12 * danger * danger;
}

const MAX_STEP = 3;
const MAX_ENTRIES = 80;

export function planTours(graph: StarGraph, scoreOf: ScoreOf, options: PlannerOptions): Tour[] {
  const { start, maxJumps, minScore, avoid, wormholes } = options;
  const costOf = (i: number) => (avoid.has(i) ? Infinity : travelCost(scoreOf(i)));
  const isTarget = (i: number) => {
    const s = graph.systems[i];
    return s.band === 'null' && s.pirate !== '' && !avoid.has(i) && scoreOf(i) >= minScore;
  };

  const tree = graph.explore(start, { costOf, wormholes });
  const entries = graph.systems
    .filter((s) => tree.hops[s.index] >= 0 && tree.hops[s.index] <= maxJumps && isTarget(s.index))
    .map((s) => ({ index: s.index, value: stopValue(graph, scoreOf, s.index) - 1.2 * tree.cost[s.index] }))
    .sort((a, b) => b.value - a.value)
    .slice(0, MAX_ENTRIES);

  const tours = entries
    .map(({ index }) => buildTour(graph, scoreOf, options, StarGraph.trace(tree, index), costOf, isTarget))
    .sort((a, b) => b.rating - a.rating);
  return pickDistinct(tours, options.proposals ?? 3);
}

function stopValue(graph: StarGraph, scoreOf: ScoreOf, index: number): number {
  const relic = RELIC_VALUE[graph.systems[index].pirate] ?? 10;
  return scoreOf(index) + relic * 0.6;
}

function buildTour(
  graph: StarGraph, scoreOf: ScoreOf, options: PlannerOptions, approach: number[],
  costOf: (i: number) => number, isTarget: (i: number) => boolean,
): Tour {
  const entry = approach[approach.length - 1];
  const stops = [entry];
  const path = [...approach];
  // I sistemi nullsec già attraversati contano come visitati.
  const visited = new Set(approach);

  while (stops.length < options.stops) {
    const tree = graph.explore(path[path.length - 1], { costOf, maxHops: MAX_STEP });
    let best = -1;
    let bestValue = -Infinity;
    for (let i = 0; i < tree.hops.length; i++) {
      if (tree.hops[i] <= 0 || visited.has(i) || !isTarget(i)) continue;
      const value = stopValue(graph, scoreOf, i) - 9 * tree.cost[i];
      if (value > bestValue) [best, bestValue] = [i, value];
    }
    if (best < 0) break;
    for (const i of StarGraph.trace(tree, best).slice(1)) {
      path.push(i);
      visited.add(i);
    }
    stops.push(best);
  }

  const averageScore = stops.reduce((sum, i) => sum + scoreOf(i), 0) / stops.length;
  const worst = Math.min(...path.slice(1).map(scoreOf), 100);
  const relic = RELIC_VALUE[graph.systems[entry].pirate] ?? 10;
  const travelJumps = approach.length - 1;
  const wander = path.length - approach.length;
  const rating = averageScore + relic * 0.6 + stops.length * 4 - travelJumps * 1.1 - wander * 1.2 - (100 - worst) * 0.35;
  const { region, pirate } = graph.systems[entry];
  return { path, stops, entry, travelJumps, averageScore, worst, rating, region, pirate };
}

/** Scarta le proposte che condividono sistemi con una già scelta. */
function pickDistinct(tours: Tour[], limit: number): Tour[] {
  const chosen: Tour[] = [];
  const used = new Set<number>();
  for (const tour of tours) {
    if (chosen.length >= limit) break;
    if (tour.stops.some((i) => used.has(i))) continue;
    chosen.push(tour);
    tour.stops.forEach((i) => used.add(i));
  }
  return chosen;
}
