import type { StarGraph } from './graph.ts';

/** Cosa fare della rotta quando il pilota cambia sistema. */
export interface Move {
  /** Sistemi della rotta ancora da percorrere, quello attuale compreso. */
  remaining: number[];
  /** Tappe da esplorare che restano. */
  stops: number[];
  here: number;
  /** Il pilota stava seguendo la rotta prima di questo salto. */
  following: boolean;
  /** Si trova in highsec. */
  safe: boolean;
  /** Salti da qui a un altro sistema, -1 se è troppo lontano. */
  hopsTo: (index: number) => number;
}

/** Salti entro cui conviene riprendere il giro invece di tornare a casa. */
const REJOIN_JUMPS = 5;

export function afterMove({ remaining, stops, here, following, safe, hopsTo }: Move): 'keep' | 'rejoin' | 'home' {
  if (remaining.includes(here)) return 'keep';
  // Senza rotta, o a rotta finita, si propone il ritorno solo dove serve; una mai iniziata resta com'è.
  if (remaining.length < 2) return safe ? 'keep' : 'home';
  if (!following) return 'keep';
  const near = stops.some((s) => remaining.includes(s)) && remaining.some((i) => {
    const hops = hopsTo(i);
    return hops >= 0 && hops <= REJOIN_JUMPS;
  });
  return near ? 'rejoin' : 'home';
}

/** Fin dove guida l'autopilota del gioco: mai, solo in highsec, o anche in lowsec fino al nullsec. */
export type Autopilot = 'none' | 'high' | 'null';

export interface LegOptions {
  /** Vero se da un sistema al successivo può pensarci l'autopilota. */
  joined: (from: number, to: number) => boolean;
  /** Tappe da esplorare: restano sempre waypoint. */
  stops: ReadonlySet<number>;
  /** Vero se tra i due sistemi il gioco non può passare da uno che l'utente vuole evitare. */
  clear?: (from: number, to: number) => boolean;
}

/** Costo per entrare in un sistema come lo vede il gioco con "Prefer Safer": il lowsec solo se serve. */
export function gameCost(graph: StarGraph, autopilot: Autopilot): (index: number) => number {
  const costs = { high: 1, low: autopilot === 'null' ? 1000 : Infinity, null: Infinity };
  return (i) => costs[graph.systems[i].band];
}

/** L'autopilota resta nelle zone scelte e usa solo i gate, non i wormhole. */
export function joinedBy(graph: StarGraph, autopilot: Autopilot): LegOptions['joined'] {
  const cost = gameCost(graph, autopilot);
  return (from, to) => Number.isFinite(cost(from) + cost(to)) && graph.neighbours[from].includes(to);
}

export interface Leg {
  waypoints: number[];
  /** Salti della rotta coperti da questo invio. */
  jumps: number;
}

/**
 * Prossimo tratto da inviare al gioco. Il sistema attuale non è una destinazione e resta fuori.
 * Il gioco rifiuta due waypoint uguali, quindi un giro con ritorno si invia a pezzi.
 *
 * Senza `auto` ogni sistema è un waypoint. Con `auto` un tratto da autopilota diventa una destinazione
 * sola, così il gioco non si ferma a ogni salto, e l'invio finisce dove finisce il tratto: il gioco non
 * conosce il seguito e non può andare oltre da solo.
 */
export function nextLeg(remaining: number[], auto?: LegOptions): Leg {
  const repeat = remaining.findIndex((s, i) => remaining.indexOf(s) < i);
  let end = repeat < 0 ? remaining.length : repeat;
  if (!auto) return { waypoints: remaining.slice(1, end), jumps: end - 1 };

  const { joined, stops, clear = () => true } = auto;
  const hop = remaining.slice(1).map((to, i) => joined(remaining[i], to));
  const last = hop.findIndex((h, i) => h && hop[i + 1] === false);
  if (last >= 0) end = Math.min(end, last + 2);

  const waypoints: number[] = [];
  let from = remaining[0];
  for (let i = 1; i < end; i++) {
    const through = hop[i - 1] && hop[i] && i < end - 1 && !stops.has(remaining[i]) && clear(from, remaining[i + 1]);
    if (!through) waypoints.push(from = remaining[i]);
  }
  return { waypoints, jumps: end - 1 };
}

/** Dove finisce il tratto da autopilota in corso: posizione in `remaining`, 0 se non ce n'è uno. */
export function autopilotGoal(remaining: number[], { joined, stops }: LegOptions): number {
  let goal = 0;
  while (goal + 1 < remaining.length && joined(remaining[goal], remaining[goal + 1])) {
    goal++;
    if (stops.has(remaining[goal])) break;
  }
  return goal;
}

/**
 * Con una destinazione sola la strada la sceglie il gioco, che non sa cosa vuoi evitare: qui si controlla
 * se un sistema escluso sta su una delle strade che può prendere.
 */
export function clearOf(graph: StarGraph, avoided: Iterable<number>, autopilot: Autopilot): (from: number, to: number) => boolean {
  const costOf = gameCost(graph, autopilot);
  const banned = [...avoided].filter((i) => Number.isFinite(costOf(i))).map((i) => ({ i, onward: graph.explore(i, { costOf }).cost }));
  if (!banned.length) return () => true;
  return (from, to) => {
    const { cost } = graph.explore(from, { costOf });
    return banned.every(({ i, onward }) => !Number.isFinite(cost[i] + onward[to]) || cost[i] + onward[to] > cost[to]);
  };
}

/**
 * Per le strade più rapide: con una destinazione sola il gioco, che preferisce i sistemi sicuri, può fare il giro
 * largo. Vero se tra i due sistemi non allunga rispetto alla strada più corta.
 */
export function directOf(graph: StarGraph, avoided: ReadonlySet<number>, autopilot: Autopilot): (from: number, to: number) => boolean {
  const game = gameCost(graph, autopilot);
  const shortest = (i: number) => (avoided.has(i) ? Infinity : 1);
  return (from, to) => graph.explore(from, { costOf: game }).hops[to] <= graph.explore(from, { costOf: shortest }).hops[to];
}

/** Evita di cambiare strada per differenze minime. */
export const worthSwitching = (current: number, candidate: number): boolean => candidate < current * 0.8;
