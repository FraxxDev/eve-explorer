/** Le regole di ogni strada dell'app: quanto costa entrare in un sistema e quale strada scegliere verso una meta. */
import { StarGraph, type Band, type PathTree, type Wormhole } from './graph.ts';

/** Aggira i pericoli, fa meno salti possibile o resta in highsec. */
export type RoadStyle = 'safe' | 'fast' | 'high';

export interface RoadRules {
  style: RoadStyle;
  /** Solo con "più sicura": sotto questo punteggio un sistema di lowsec o nullsec si evita, se c'è un'altra strada. */
  minScore: number;
  /** Viaggio con merce o bottino: il pericolo pesa di più e si passa solo dai gate. */
  cargo: boolean;
}

/**
 * Sotto questo punteggio un sistema si evita sempre se esiste un'altra strada, anche quando la soglia dell'utente non si
 * può rispettare: a fine scala il punteggio non distingue più un pericolo grave da uno estremo. Misurato su 14 ore di
 * kill vere (28/12/2026): i ritorni che passano da un sistema sotto 20 scendono dal 3,7% al 2%, che non ha alternative,
 * con 0,4 salti in più e le stesse kill incrociate. Un limite a 40 non riduce il rischio.
 */
const DEADLY = 20;
export const isDeadly = (score: number, band: Band): boolean => isBelow(DEADLY, score, band);

/** Punteggio sotto cui un sistema va segnalato quando non c'è una soglia scelta dall'utente. */
export const DANGER_SCORE = 50;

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
/**
 * Con un carico perdere la nave costa di più: fuori dall'highsec il pericolo pesa 4 volte tanto. Valore scelto rifacendo
 * 17.000 ritorni a Jita su 14 ore di kill vere (28/12/2026): quelli che passano da un sistema entro 15 minuti da una
 * kill scendono dal 21% al 15%, con 14 salti in più in media. Oltre 4 migliora poco e la strada si allunga ancora.
 */
const CARGO_DANGER = 4;
/** Con un carico, peso in più di ogni salto: a rischio quasi uguale vince la strada più corta. */
const CARGO_JUMP = 0.25;

export function travelCost(score: number, band: Band): number {
  const danger = (100 - score) / 100;
  return 1 + (band === 'high' ? HIGHSEC_DANGER_COST : DANGER_COST) * danger * danger;
}

/** Così piccolo che tutti i pericoli di una strada insieme non valgono un salto: decide solo a parità di salti. */
const TIE_BREAK = 1e-4;

/** Costo per entrare in un sistema. `extra` sono i salti in più accettati per altri motivi, come una tempesta. */
export function roadCost({ style, cargo }: Pick<RoadRules, 'style' | 'cargo'>, score: number, band: Band, extra = 0): number {
  const base = travelCost(score, band);
  if (style === 'fast') return 1 + (base - 1 + extra) * TIE_BREAK;
  return base + extra + (cargo ? CARGO_JUMP + (band === 'high' ? 0 : (CARGO_DANGER - 1) * (base - 1)) : 0);
}

/** Vero se il punteggio del sistema è sotto la soglia. In highsec non conta: ci si muore di rado. */
export const isBelow = (minScore: number, score: number, band: Band): boolean => band !== 'high' && score < minScore;

export interface RoadOptions {
  avoid?: ReadonlySet<number>;
  /** Salti in più accettati pur di non entrare in un sistema. */
  extra?: (index: number) => number;
  wormholes?: Wormhole[];
  /** Strade che arrivano al punto dato invece di partirne. */
  inbound?: boolean;
}

/** Strade tra un punto e tutti gli altri. */
export interface Ways {
  /** Estremi inclusi, nel verso del viaggio. Vuoto se con queste regole non ci si arriva. */
  path(other: number): number[];
  /** Salti, -1 se non ci si arriva. */
  hops(other: number): number;
  /** Infinity se non ci si arriva. */
  cost(other: number): number;
}

interface Found {
  tree: PathTree;
  /** Ultimo sistema dell'albero, se la meta sta appena fuori. */
  via?: number;
}

/**
 * Con "più sicura" si cerca prima una strada tutta sopra la soglia, meta esclusa: quella l'ha scelta l'utente. Se non c'è
 * si torna alla più prudente senza soglia, col peso dei viaggi con carico anche a stiva vuota. Misurato su 14 ore di kill vere (28/12/2026), dagli hub
 * al nullsec con soglia 80: le strade che incrociano una kill scendono dal 18,6% al 16,5%, con 10 salti in più; col peso a
 * stiva vuota restano il 18,2%. Abbassare la soglia per gradi allunga ancora senza ridurre il rischio, tranne l'ultimo
 * gradino: i sistemi sotto DEADLY.
 *
 * "Solo highsec" non esce mai dall'highsec. Chi parte da fuori ci entra per la strada più prudente, e poi ci resta.
 */
export function waysBetween(graph: StarGraph, point: number, rules: RoadRules, scoreOf: (index: number) => number, { avoid, extra, wormholes = [], inbound = false }: RoadOptions = {}): Ways {
  const { systems } = graph;
  const band = (i: number) => systems[i].band;
  const costOf = (i: number) => (avoid?.has(i) ? Infinity : roadCost(rules, scoreOf(i), band(i), extra?.(i)));
  const carefulCost = (i: number) => (avoid?.has(i) ? Infinity : roadCost({ ...rules, cargo: true }, scoreOf(i), band(i), extra?.(i)));
  const allows = rules.style !== 'high' ? undefined : (from: number, to: number) => (inbound ? band(to) !== 'high' || band(from) === 'high' : band(from) !== 'high' || band(to) === 'high');
  const strict = rules.style === 'safe' && rules.minScore > 0;
  const below = (limit: number, i: number) => isBelow(limit, scoreOf(i), band(i));

  /** Limiti da provare, dal più severo: vale la prima strada che arriva alla meta. */
  const limits = rules.style === 'fast' ? [0] : [...(strict && rules.minScore > DEADLY ? [rules.minScore] : []), DEADLY, 0];
  const trees: PathTree[] = [];
  const treeOf = (step: number): PathTree => {
    const cost = strict && step ? carefulCost : costOf;
    return (trees[step] ??= graph.explore(point, { costOf: (i) => (below(limits[step], i) ? Infinity : cost(i)), wormholes, allows }));
  };
  const reach = (other: number): Found | undefined => {
    for (const [step, limit] of limits.entries()) {
      const tree = treeOf(step);
      if (Number.isFinite(tree.cost[other])) return { tree };
      if (!below(limit, other) || !Number.isFinite(costOf(other))) continue;
      const links = [...graph.neighbours[other], ...wormholes.flatMap((w) => (w.from === other ? [w.to] : w.to === other ? [w.from] : []))]
        .filter((i) => Number.isFinite(tree.cost[i]) && (!allows || allows(i, other)));
      if (links.length) return { tree, via: links.reduce((best, i) => (tree.cost[i] < tree.cost[best] ? i : best)) };
    }
    return undefined;
  };

  return {
    path(other) {
      const found = reach(other);
      if (!found) return [];
      const path = found.via === undefined ? StarGraph.trace(found.tree, other) : [...StarGraph.trace(found.tree, found.via), other];
      return inbound ? path.reverse() : path;
    },
    hops(other) {
      const found = reach(other);
      return !found ? -1 : found.via === undefined ? found.tree.hops[other] : found.tree.hops[found.via] + 1;
    },
    cost(other) {
      const found = reach(other);
      return !found ? Infinity : found.via === undefined ? found.tree.cost[other] : found.tree.cost[found.via] + costOf(other);
    },
  };
}

export interface RoadState {
  /** Costo della strada con le regole scelte, senza contare la soglia. */
  cost: number;
  /** Sistemi sotto la soglia, meta esclusa. */
  below: number;
  /** Sistemi da evitare sempre, se si può; meta esclusa. */
  deadly: number;
}

/** Su una strada lunga anche un solo sistema diventato pericoloso basta a cambiare, pur pesando poco sul totale. */
const CLEAR_GAIN = 40;

/** Conviene cambiare strada? Evita di farlo per differenze minime, ma lasciare un sistema mortale o tornare sopra la soglia vale sempre. */
export function worthSwitching(now: RoadState, other: RoadState): boolean {
  if (now.deadly !== other.deadly) return now.deadly > other.deadly;
  if (now.below > 0 && !other.below) return true;
  return other.below <= now.below && (other.cost < now.cost * 0.8 || now.cost - other.cost > CLEAR_GAIN);
}
