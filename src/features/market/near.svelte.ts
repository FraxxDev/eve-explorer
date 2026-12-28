/** Dove si cerca chi vende: salti dalla partenza e regioni da leggere, per "Compra vicino" e per il carrello. */
import { untrack } from 'svelte';
import type { StarSystem } from '../../lib/domain/graph.ts';
import type { Ways } from '../../lib/domain/roads.ts';
import { game } from '../../lib/state/game.svelte.ts';
import { intel } from '../../lib/state/intel.svelte.ts';
import { avoided, rulesOf, storms, waysFrom } from '../../lib/state/roads.ts';
import { settings } from '../../lib/state/settings.svelte.ts';
import { origin } from './origin.svelte.ts';

/** "Solo highsec" qui sceglie i venditori; la strada la decide la scelta per i viaggi con carico. */
const wanted = (s: StarSystem): boolean => settings.buyBand === 'any' || s.band === 'high';

class Near {
  private allRegions = $derived([...new Set(game.graph.systems.map((s) => s.regionId))]);
  /** Regioni di cui si sono lette le kill: cambia di rado, mentre i punteggi cambiano a ogni kill. */
  private checked = $derived.by(() => {
    void intel.version;
    return this.allRegions.filter(intel.hasRegion).length;
  });

  /** Strade da ogni sistema già chiesto: calcolarle costa, e il carrello le richiede a ogni ritocco. */
  private ways = $derived.by(() => {
    void [intel.updated, this.checked, rulesOf('cargo'), avoided(), storms()];
    const known = new Map<number, Ways>();
    return (from: number): Ways => {
      let ways = known.get(from);
      if (!ways) known.set(from, (ways = waysFrom(from, 'cargo')));
      return ways;
    };
  });

  /** Salti della strada che la rotta farà davvero; Infinity se non ci si arriva o se lì non si vuole comprare. */
  hops = (a: number, b: number): number => {
    const [from, to] = [game.graph.get(a), game.graph.get(b)];
    if (!from || !to || !wanted(to)) return Infinity;
    const { ways } = this;
    const jumps = untrack(() => ways(from.index).hops(to.index));
    return jumps < 0 ? Infinity : jumps;
  };

  jumpsTo = (systemId: number): number => (origin.system ? this.hops(origin.system.id, systemId) : Infinity);

  /** Regioni con almeno una stazione raggiungibile, in ordine e separate da virgole: così si confrontano al volo. */
  regions = $derived([...new Set(game.graph.systems.filter((s) => s.stations && wanted(s) && this.jumpsTo(s.id) <= settings.buyJumps).map((s) => s.regionId))].sort((a, b) => a - b).join());

  /** Con la strada "solo highsec" chi manca può essere solo irraggiungibile: i messaggi lo dicono. */
  highOnly = $derived(rulesOf('cargo').style === 'high');
}

export const near = new Near();
