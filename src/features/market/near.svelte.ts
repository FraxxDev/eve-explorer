/** Dove si cerca chi vende: salti dalla partenza e regioni da leggere, per "Compra vicino" e per il carrello. */
import { game } from '../../lib/state/game.svelte.ts';
import { settings } from '../../lib/state/settings.svelte.ts';
import { origin } from './origin.svelte.ts';

/** Con "solo highsec" anche la strada resta in highsec. */
const bandCost = (): ((index: number) => number) | undefined =>
  (settings.buyBand === 'high' ? (i) => (game.graph.systems[i].band === 'high' ? 1 : Infinity) : undefined);

class Near {
  private tree = $derived(origin.system && game.graph.explore(origin.system.index, { maxHops: settings.buyJumps, costOf: bandCost() }));

  jumpsTo = $derived((systemId: number): number => {
    const target = game.graph.get(systemId);
    const hops = target && this.tree ? this.tree.hops[target.index] : -1;
    return hops < 0 ? Infinity : hops;
  });

  /** Salti da ogni sistema già chiesto: calcolarli costa, e il carrello li richiede a ogni ritocco. */
  private trees = $derived.by(() => {
    const costOf = bandCost();
    const known = new Map<number, Int32Array>();
    return (id: number) => {
      let tree = known.get(id);
      if (!tree) known.set(id, (tree = game.graph.explore(game.graph.get(id)!.index, { costOf }).hops));
      return tree;
    };
  });

  /** Salti tra due sistemi qualsiasi, nella stessa zona; Infinity se non ci si arriva. */
  hops = (a: number, b: number): number => {
    const target = game.graph.get(b);
    const jumps = target ? this.trees(a)[target.index] : -1;
    return jumps < 0 ? Infinity : jumps;
  };

  /** Regioni con almeno una stazione raggiungibile, in ordine e separate da virgole: così si confrontano al volo. */
  regions = $derived(this.tree ? [...new Set(game.graph.systems.filter((s) => s.stations && this.tree!.hops[s.index] >= 0).map((s) => s.regionId))].sort((a, b) => a - b).join() : '');
}

export const near = new Near();
