/** Cerca i giri nullsec più tranquilli partendo da un sistema. */
import { RELIC_VALUE } from '../data/pirates.ts';
import { StarGraph, type Wormhole } from './graph.ts';
import { isBelow, roadCost, travelCost, waysBetween, type RoadRules, type Ways } from './roads.ts';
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
  /** Regole della strada d'andata e tra le tappe. */
  roads?: RoadRules;
  /** Regole del ritorno, con il bottino a bordo. */
  homeRoads?: RoadRules;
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
/** Differenza massima, in salti per sistema, tra due strade che si considerano uguali. Il pericolo non cambia. */
const ROAD_JITTER = 0.4;

/** Numero tra 0 e 1 che dipende solo da seme e sistema. */
function chance(seed: number, index: number): number {
  let h = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(index + 1, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 2 ** 32;
}

const ROADS: RoadRules = { style: 'safe', minScore: 0, cargo: false };
const PROPOSALS = 3;
const HOME_ROADS: RoadRules = { ...ROADS, cargo: true };

const lowest = (tours: Tour[]): number => Math.min(...tours.map((t) => t.worst));

/**
 * Restare sopra la soglia può consumare i salti a disposizione: se così i giri sono pochi, o uno la viola comunque, si
 * cerca anche senza soglia sulla strada e si tiene il risultato migliore. Misurato su 13 ore di kill vere (28/12/2026):
 * da Jita con 25 salti e soglia 80 le ricerche con meno di 3 giri tornano dal 15% a zero, con lo stesso rischio.
 */
export function planTours(graph: StarGraph, scoreOf: ScoreOf, options: PlannerOptions): Tour[] {
  const { roads = ROADS, proposals = PROPOSALS, minScore } = options;
  const tours = searchTours(graph, scoreOf, options);
  if (roads.style !== 'safe' || !roads.minScore || (tours.length >= proposals && lowest(tours) >= minScore)) return tours;
  const wider = searchTours(graph, scoreOf, { ...options, roads: { ...roads, minScore: 0 } });
  return wider.length > tours.length || (wider.length === tours.length && lowest(wider) > lowest(tours)) ? wider : tours;
}

function searchTours(graph: StarGraph, scoreOf: ScoreOf, options: PlannerOptions): Tour[] {
  const { start, maxJumps, minScore, avoid, wormholes, storms, variety, roads = ROADS, homeRoads = HOME_ROADS } = options;
  // Chi vuole arrivare prima non accetta salti in più per cambiare strada.
  const extra = (i: number) => stormCost(storms, i) + (variety && roads.style !== 'fast' ? ROAD_JITTER * chance(variety.seed, i) : 0);
  const isTarget = (i: number) => {
    const s = graph.systems[i];
    return s.band === 'null' && s.pirate !== '' && !avoid.has(i) && !options.skip?.has(i) && !stormCost(storms, i) && scoreOf(i) >= minScore;
  };

  const ways = waysBetween(graph, start, roads, scoreOf, { avoid, extra, wormholes });
  // Il ritorno usa solo i gate, perché un wormhole può chiudersi mentre si esplora, ed è sempre il più sicuro: la varietà non lo tocca.
  const home = options.returnTrip ? waysBetween(graph, start, homeRoads, scoreOf, { avoid, extra: (i) => stormCost(storms, i), inbound: true }) : undefined;
  const ranked = graph.systems
    .filter((s) => isTarget(s.index) && ways.hops(s.index) >= 0 && ways.hops(s.index) <= maxJumps)
    .map((s) => ({ index: s.index, value: stopValue(graph, scoreOf, s.index, storms) - 1.2 * ways.cost(s.index) + (reachesStorm(storms, [s.index]) ? STORM_FIRST : 0) }))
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
    .map(({ index }) => buildTour(graph, scoreOf, options, ways.path(index), extra, isTarget, home))
    .filter((t) => t !== undefined)
    .sort((a, b) => b.rating - a.rating);
  const limit = options.proposals ?? PROPOSALS;
  const best = pickDistinct(tours, limit);
  if (!variety) return best;
  const { allowed, floor } = limitsOf(best, minScore);
  // Un viaggio lungo per poche tappe non è un'alternativa, a meno che non ci sia altro.
  const longest = Math.max(...tours.map((t) => t.stops.length));
  const enough = Math.min(options.stops, longest) * MIN_STOPS;
  return pickVaried(tours.filter((t) => t.risk <= allowed && t.worst >= floor && t.stops.length >= enough), limit, variety);
}

/** Lo stesso giro, con le stesse tappe, sulle strade scelte adesso. Undefined se una tappa non si raggiunge più. */
export function repave(graph: StarGraph, scoreOf: ScoreOf, options: PlannerOptions, tour: Tour): Tour | undefined {
  const { avoid, storms, wormholes, roads = ROADS, homeRoads = HOME_ROADS } = options;
  const extra = (i: number) => stormCost(storms, i);
  let out = [tour.path[0]];
  let travelJumps = 0;
  for (const [i, stop] of tour.stops.entries()) {
    const leg = waysBetween(graph, out[out.length - 1], roads, scoreOf, { avoid, extra, wormholes: i ? [] : wormholes }).path(stop);
    if (!leg.length) return undefined;
    out = [...out, ...leg.slice(1)];
    if (!i) travelJumps = leg.length - 1;
  }
  const back = tour.returnJumps ? waysBetween(graph, out[out.length - 1], homeRoads, scoreOf, { avoid, extra }).path(tour.path[0]) : [];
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
  extra: (i: number) => number, isTarget: (i: number) => boolean, home?: Ways,
): Tour | undefined {
  const { avoid, roads = ROADS } = options;
  const blocked = (i: number) => avoid.has(i) || (roads.style === 'safe' && isBelow(roads.minScore, scoreOf(i), graph.systems[i].band));
  const costOf = (i: number) => (blocked(i) ? Infinity : roadCost(roads, scoreOf(i), graph.systems[i].band, extra(i)));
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
  const back = home ? home.path(path[path.length - 1]) : [];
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
