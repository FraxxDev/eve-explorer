/** Le strade secondo le preferenze: una scelta per i viaggi senza carico, una per quelli con merce o bottino. */
import { waysBetween, type RoadRules, type RoadStyle, type Ways } from '../domain/roads.ts';
import { stormCost, type StormChoice } from '../domain/planner.ts';
import { game } from './game.svelte.ts';
import { intel } from './intel.svelte.ts';
import { settings } from './settings.svelte.ts';

/** `empty`: Viaggio e giri. `cargo`: ritorno a casa, Vendi, "Compra vicino" e carrello. */
export type Load = 'empty' | 'cargo';

export interface RoadChange {
  style?: RoadStyle;
  minScore?: number;
}

export const rulesOf = (load: Load): RoadRules => (load === 'cargo'
  ? { style: settings.cargoRoads, minScore: settings.cargoMinScore, cargo: true }
  : { style: settings.roads, minScore: settings.minScore, cargo: false });

/** Salva la scelta. Per ricalcolare anche la rotta attiva usa `route.changeRoads`. */
export function saveRules(load: Load, { style, minScore }: RoadChange): void {
  if (load === 'cargo') Object.assign(settings, style && { cargoRoads: style }, minScore !== undefined && { cargoMinScore: minScore });
  else Object.assign(settings, style && { roads: style }, minScore !== undefined && { minScore });
}

export const avoided = (): Set<number> => new Set(settings.avoid.flatMap((id) => game.graph.get(id)?.index ?? []));

export const storms = (): StormChoice => ({ mode: settings.electricStorms, electric: intel.electric });

/** Strade da un sistema. Con un carico solo gate: un wormhole può chiudersi, e il confronto tra mercati non li conta. */
export function waysFrom(from: number, load: Load): Ways {
  const choice = storms();
  return waysBetween(game.graph, from, rulesOf(load), intel.scoreOf, {
    avoid: avoided(), extra: (i) => stormCost(choice, i), wormholes: load === 'empty' && settings.useWormholes ? intel.wormholes : [],
  });
}

/** Regioni attraversate; quelle dei wormhole non hanno un elenco di kill. */
export const regionsOf = (path: number[]): number[] =>
  [...new Set(path.map((i) => game.graph.systems[i].regionId).filter((id) => id < 11_000_000))];
