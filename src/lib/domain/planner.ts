/** Cerca i giri nullsec più tranquilli partendo da un sistema. */
import { RELIC_VALUE } from '../data/pirates.ts';
import { StarGraph, type Band, type PathTree, type Wormhole } from './graph.ts';
import type { StormMode, StormStrength } from './storms.ts';

/** Tempeste elettriche: dove sono e se girarci al largo, non badarci o cercarle. */
export interface StormChoice {
  mode: StormMode;
  electric: ReadonlyMap<number, StormStrength>;
}

/** Zona di un giro già proposto: regione, ID del primo sistema nullsec in cui si entra e ID della prima tappa. */
export interface Passage {
  region: string;
  gate: number;
  first: number;
}

/** Giri vari: tra quelli buoni ne sceglie di diversi ogni volta. */
export interface Variety {
  /** Stesso numero, stessi giri: così la verifica delle kill non rimescola le proposte. */
  seed: number;
  /** Giri mostrati nelle ricerche passate, dalla più recente. */
  seen: readonly (readonly Passage[])[];
}

export interface PlannerOptions {
  start: number;
  maxJumps: number;
  /** Quanti sistemi nullsec visitare nel giro. */
  stops: number;
  minScore: number;
  avoid: Set<number>;
  /** Sistemi già esplorati da poco: si attraversano, ma non sono tappe. */
  skip?: ReadonlySet<number>;
  wormholes: Wormhole[];
  storms?: StormChoice;
  /** Strade più sicure (se manca) o con meno salti. */
  roads?: RoadStyle;
  /** Aggiunge la strada per tornare alla partenza. */
  returnTrip?: boolean;
  /** Quante proposte restituire, ciascuna in una zona diversa. */
  proposals?: number;
  /** Se manca, propone sempre i giri col punteggio più alto. */
  variety?: Variety;
}

export interface Tour {
  /** Percorso completo, sistemi attraversati e ritorno compresi. */
  path: number[];
  /** Sistemi nullsec da scansionare, in ordine. */
  stops: number[];
  entry: number;
  travelJumps: number;
  /** Salti dall'ultima tappa alla partenza; 0 se il ritorno non è richiesto. */
  returnJumps: number;
  averageScore: number;
  /** Punteggio più basso incontrato lungo il percorso, highsec escluso. */
  worst: number;
  rating: number;
  /** Quanto pesa sul punteggio il pericolo della strada. */
  risk: number;
  /** Sistemi nullsec diversi e non ancora visitati lungo tutto il percorso: ognuno può avere signature. */
  fresh: number;
  /** ID del primo sistema nullsec del percorso. */
  gate: number;
  /** ID della prima tappa. */
  first: number;
  region: string;
  pirate: string;
}

type ScoreOf = (index: number) => number;

/**
 * Un sistema rischioso "costa" come una deviazione di più salti. Peso scelto ripianificando 24 ore
 * di kill vere (27/12/2026): tra gli stessi estremi, le strade con una kill nell'ora dopo scendono
 * dal 56% (la più corta) al 28%. Oltre 40 la strada si allunga senza diventare più sicura.
 */
const DANGER_COST = 40;
/**
 * In highsec si va quasi per la via più corta: nelle stesse 24 ore c'era una kill ogni 6800 salti,
 * contro 270 in lowsec e 310 in nullsec. Il peso, 25 volte più basso, serve solo tra strade simili.
 */
const HIGHSEC_DANGER_COST = DANGER_COST / 25;

export function travelCost(score: number, band: Band): number {
  const danger = (100 - score) / 100;
  return 1 + (band === 'high' ? HIGHSEC_DANGER_COST : DANGER_COST) * danger * danger;
}

/** Come si sceglie la strada: aggirando i pericoli, o con meno salti possibile. */
export type RoadStyle = 'safe' | 'fast';
/** Così piccolo che tutti i pericoli di una strada insieme non valgono un salto: decide solo a parità di salti. */
const TIE_BREAK = 1e-4;

/** Costo per entrare in un sistema, tempeste comprese, secondo il tipo di strada scelto. */
export function roadCost(roads: RoadStyle, score: number, band: Band, storm = 0): number {
  const cost = travelCost(score, band) + storm;
  return roads === 'fast' ? 1 + (cost - 1) * TIE_BREAK : cost;
}

/**
 * Salti in più che si accettano, per ogni sistema, pur di aggirare una tempesta elettrica. Valore scelto
 * a mano, non misurato: non è infinito perché chi ci si trova dentro deve poterne uscire.
 */
const STORM_DETOUR = 3;
export const stormCost = (storms: StormChoice | undefined, index: number): number =>
  (storms?.mode === 'avoid' && storms.electric.has(index) ? STORM_DETOUR : 0);

/** Chi cerca le tempeste vede per primi i giri che arrivano nella zona centrale, se i suoi limiti lo permettono. */
const STORM_FIRST = 1000;
/** Tra le altre tappe, preferenza in punti: solo nella zona centrale ci sono siti relic in più. Scelta a mano. */
const STORM_BONUS: Record<StormStrength, number> = { core: 60, periphery: 15 };
const stormBonus = (storms: StormChoice | undefined, index: number): number => {
  const strength = storms?.mode === 'seek' ? storms.electric.get(index) : undefined;
  return strength ? STORM_BONUS[strength] : 0;
};

const reachesStorm = (storms: StormChoice | undefined, stops: number[]): boolean =>
  storms?.mode === 'seek' && stops.some((i) => storms.electric.get(i) === 'core');

const MAX_STEP = 3;
const MAX_ENTRIES = 80;

/*
 * Giri vari. Valori scelti rifacendo la scelta ora per ora su 14 ore di kill vere (28/12/2026), da cinque hub con 25 e
 * 35 salti. Contro i giri fissi: 11 sistemi nullsec nuovi per giro invece di 8 e 6 regioni proposte invece di 4. Kill
 * sulla strada nell'ora dopo: 16% dei giri contro 14,5%, entro l'errore della prova; nelle due ore dopo 32% contro 27%,
 * anche perché i giri sono più lunghi. Premiare di più i sistemi nuovi porta il 16% fino al 25%.
 */
/** Punti di rischio in più accettati rispetto al più rischioso dei giri fissi. */
const RISK_MARGIN = 20;
/** Punteggio minimo di ogni sistema della strada, se i giri fissi ci riescono. */
const ROAD_FLOOR = 85;
/** Parte delle tappe chieste che un giro deve avere. */
const MIN_STOPS = 0.5;
/** Quanto conta il caso: un giro peggiore di tanti punti esce circa 3 volte meno. */
const SPREAD = 20;
/** Punti tolti a una regione, a un ingresso o a una prima tappa proposti nell'ultima ricerca; a ogni ricerca contano meno. */
const SEEN_COST = 50;
const SEEN_FADE = 0.75;
/** Punti per ogni sistema nullsec nuovo toccato: più sistemi, più signature. */
const FRESH_BONUS = 4;
/** Salti in più accettati, per ogni sistema, pur di non ripassare al ritorno da dove si è già stati. */
const REPEAT_COST = 3;
/** Differenza massima, in salti per sistema, tra due strade che si considerano uguali. Il pericolo non cambia. */
const ROAD_JITTER = 0.4;

/** Numero tra 0 e 1 che dipende solo da seme e sistema. */
function chance(seed: number, index: number): number {
  let h = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(index + 1, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 2 ** 32;
}

export function planTours(graph: StarGraph, scoreOf: ScoreOf, options: PlannerOptions): Tour[] {
  const { start, maxJumps, minScore, avoid, wormholes, storms, variety } = options;
  const fast = options.roads === 'fast';
  const plain = roadsOf(graph, scoreOf, options);
  // Chi vuole arrivare prima non accetta salti in più per cambiare strada.
  const roads = (seed?: number) => (seed === undefined || fast ? plain : (i: number) => plain(i) + ROAD_JITTER * chance(seed, i));
  const costOf = roads(variety?.seed);
  const isTarget = (i: number) => {
    const s = graph.systems[i];
    return s.band === 'null' && s.pirate !== '' && !avoid.has(i) && !options.skip?.has(i) && !stormCost(storms, i) && scoreOf(i) >= minScore;
  };

  const tree = graph.explore(start, { costOf, wormholes });
  // Il ritorno usa solo i gate: un wormhole può chiudersi mentre si esplora.
  const home = options.returnTrip ? (wormholes.length || variety ? graph.explore(start, { costOf: roads(variety && variety.seed + 1) }) : tree) : undefined;
  const ranked = graph.systems
    .filter((s) => tree.hops[s.index] >= 0 && tree.hops[s.index] <= maxJumps && isTarget(s.index))
    .map((s) => ({ index: s.index, value: stopValue(graph, scoreOf, s.index, storms) - 1.2 * tree.cost[s.index] + (reachesStorm(storms, [s.index]) ? STORM_FIRST : 0) }))
    .sort((a, b) => b.value - a.value);
  // Il migliore di ogni costellazione passa sempre: i primi in assoluto stanno quasi tutti nelle stesse regioni.
  const areas = new Set<string>();
  const entries = ranked.filter(({ index }, place) => {
    const { constellation } = graph.systems[index];
    const first = !areas.has(constellation);
    areas.add(constellation);
    return first || place < MAX_ENTRIES;
  });

  const tours = entries
    .map(({ index }) => buildTour(graph, scoreOf, options, StarGraph.trace(tree, index), costOf, isTarget, home))
    .filter((t) => t !== undefined)
    .sort((a, b) => b.rating - a.rating);
  const limit = options.proposals ?? 3;
  const best = pickDistinct(tours, limit);
  if (!variety) return best;
  const { allowed, floor } = limitsOf(best, minScore);
  // Un viaggio lungo per poche tappe non è un'alternativa, a meno che non ci sia altro.
  const longest = Math.max(...tours.map((t) => t.stops.length));
  const enough = Math.min(options.stops, longest) * MIN_STOPS;
  return pickVaried(tours.filter((t) => t.risk <= allowed && t.worst >= floor && t.stops.length >= enough), limit, variety).map((tour) => {
    if (!tour.returnJumps || fast) return tour;
    // Tornare da un'altra parte fa vedere più sistemi: vale solo se la strada resta entro gli stessi limiti.
    const out = tour.path.slice(0, tour.path.length - tour.returnJumps);
    const passed = new Set(out.filter((i) => graph.systems[i].band === 'null'));
    const back = graph.path(out[out.length - 1], start, { costOf: (i) => costOf(i) + (passed.has(i) ? REPEAT_COST : 0) });
    const loop = finish(graph, scoreOf, options, out, tour.stops, tour.travelJumps, back);
    return loop.fresh > tour.fresh && loop.risk <= allowed && loop.worst >= floor ? loop : tour;
  });
}

const roadsOf = (graph: StarGraph, scoreOf: ScoreOf, { avoid, roads = 'safe', storms }: PlannerOptions) => (i: number): number =>
  (avoid.has(i) ? Infinity : roadCost(roads, scoreOf(i), graph.systems[i].band, stormCost(storms, i)));

/** Lo stesso giro, con le stesse tappe, sulle strade del tipo scelto adesso. Undefined se una tappa non si raggiunge più. */
export function repave(graph: StarGraph, scoreOf: ScoreOf, options: PlannerOptions, tour: Tour): Tour | undefined {
  const costOf = roadsOf(graph, scoreOf, options);
  let out = [tour.path[0]];
  let travelJumps = 0;
  for (const [i, stop] of tour.stops.entries()) {
    const leg = graph.path(out[out.length - 1], stop, { costOf, wormholes: i ? [] : options.wormholes });
    if (!leg.length) return undefined;
    out = [...out, ...leg.slice(1)];
    if (!i) travelJumps = leg.length - 1;
  }
  const back = tour.returnJumps ? graph.path(out[out.length - 1], tour.path[0], { costOf }) : [];
  if (tour.returnJumps && !back.length) return undefined;
  return finish(graph, scoreOf, options, out, tour.stops, travelJumps, back);
}

/** Limiti dei giri vari, presi da quelli fissi: poco più rischio in tutto e nessun sistema peggiore del loro peggiore, oltre la soglia. */
function limitsOf(best: Tour[], minScore: number): { allowed: number; floor: number } {
  return { allowed: Math.max(...best.map((t) => t.risk)) + RISK_MARGIN, floor: Math.min(Math.max(minScore, ROAD_FLOOR), ...best.map((t) => t.worst)) };
}

/** Come le alternative di un navigatore: estrae a sorte, con più probabilità per i migliori e meno per le zone già proposte. */
function pickVaried(tours: Tour[], limit: number, { seed, seen }: Variety): Tour[] {
  const familiar = (t: Tour) => seen.reduce((sum, search, age) =>
    sum + SEEN_FADE ** age * (['region', 'gate', 'first'] as const).filter((key) => search.some((p) => p[key] === t[key])).length, 0);
  const drawn = tours
    // Rispetto al punteggio fisso il rischio conta doppio, per compensare la strada in più. Sommare questo termine casuale equivale a estrarre con probabilità exp(punteggio / SPREAD).
    .map((tour) => ({ tour, key: tour.rating + FRESH_BONUS * tour.fresh - tour.risk - SEEN_COST * familiar(tour) - SPREAD * Math.log(-Math.log(chance(seed, tour.entry) || Number.MIN_VALUE)) }))
    .sort((a, b) => b.key - a.key)
    .map(({ tour }) => tour);
  const regions = new Set<string>();
  const spread = drawn.filter(({ region }) => !regions.has(region) && regions.add(region));
  // Prima una proposta per regione; se le regioni non bastano, altre zone delle stesse.
  return pickDistinct([...spread, ...drawn], limit);
}

function stopValue(graph: StarGraph, scoreOf: ScoreOf, index: number, storms?: StormChoice): number {
  const relic = RELIC_VALUE[graph.systems[index].pirate] ?? 10;
  return scoreOf(index) + relic * 0.6 + stormBonus(storms, index);
}

function buildTour(
  graph: StarGraph, scoreOf: ScoreOf, options: PlannerOptions, approach: number[],
  costOf: (i: number) => number, isTarget: (i: number) => boolean, home?: PathTree,
): Tour | undefined {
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
      const value = stopValue(graph, scoreOf, i, options.storms) - 9 * tree.cost[i];
      if (value > bestValue) [best, bestValue] = [i, value];
    }
    if (best < 0) break;
    for (const i of StarGraph.trace(tree, best).slice(1)) {
      path.push(i);
      visited.add(i);
    }
    stops.push(best);
  }

  // I gate valgono nei due sensi: la strada migliore da casa, al contrario, è la migliore per tornare.
  const back = home ? StarGraph.trace(home, path[path.length - 1]).reverse() : [];
  if (home && !back.length) return undefined;
  return finish(graph, scoreOf, options, path, stops, approach.length - 1, back);
}

/** Aggiunge il ritorno e calcola il punteggio del giro. */
function finish(graph: StarGraph, scoreOf: ScoreOf, options: PlannerOptions, out: number[], stops: number[], travelJumps: number, back: number[]): Tour {
  const path = [...out, ...back.slice(1)];
  const returnJumps = Math.max(0, back.length - 1);
  const wander = out.length - 1 - travelJumps;
  const [entry] = stops;

  const averageScore = stops.reduce((sum, i) => sum + scoreOf(i), 0) / stops.length;
  const worst = Math.min(...path.slice(1).filter((i) => graph.systems[i].band !== 'high').map(scoreOf), 100);
  const relic = RELIC_VALUE[graph.systems[entry].pirate] ?? 10;
  /** Pericolo sommato su tutta la strada, in salti equivalenti. */
  const exposure = path.slice(1).reduce((sum, i) => sum + travelCost(scoreOf(i), graph.systems[i].band) - 1 + stormCost(options.storms, i), 0);
  const stormy = stops.reduce((sum, i) => sum + stormBonus(options.storms, i), 0) / stops.length + (reachesStorm(options.storms, stops) ? STORM_FIRST : 0);
  const risk = exposure * 2 + (100 - worst) * 0.35;
  const fresh = new Set(path.filter((i) => graph.systems[i].band === 'null' && graph.systems[i].pirate && !options.skip?.has(i))).size;
  const rating = averageScore + relic * 0.6 + stormy + stops.length * 4 - travelJumps * 1.1 - wander * 1.2 - returnJumps * 0.8 - risk;
  const gate = graph.systems[path.find((i) => graph.systems[i].band === 'null') ?? entry].id;
  const { region, pirate } = graph.systems[entry];
  return { path, stops, entry, travelJumps, returnJumps, averageScore, worst, rating, risk, fresh, gate, first: graph.systems[entry].id, region, pirate };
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
