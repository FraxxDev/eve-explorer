/** Da dove si contano i salti nel Mercato: partenza scelta, posizione del personaggio o partenza dei giri. */
import type { StarSystem } from '../../lib/domain/graph.ts';
import { game } from '../../lib/state/game.svelte.ts';
import { pilot } from '../../lib/state/pilot.svelte.ts';
import { settings } from '../../lib/state/settings.svelte.ts';
import { cargo } from '../sell/cargo.svelte.ts';

export interface Distance {
  /** Strada più corta, per qualunque sistema. */
  jumps: number;
  /** Salti restando in highsec, se la strada più corta ne esce e ce n'è una. */
  high?: number;
}

class Origin {
  system = $derived<StarSystem | undefined>(game.graph.get(cargo.origin ?? pilot.systemId ?? settings.startSystem));
  private short = $derived(this.system && game.graph.explore(this.system.index));
  private safe = $derived(this.system && game.graph.explore(this.system.index, { costOf: (i) => (game.graph.systems[i].band === 'high' ? 1 : Infinity) }));

  /** undefined se il luogo non si raggiunge con i gate, come il mercato unico del PLEX. */
  to(systemId: number): Distance | undefined {
    const target = game.graph.get(systemId);
    const jumps = target ? this.short?.hops[target.index] ?? -1 : -1;
    if (jumps < 0) return undefined;
    const high = this.safe!.hops[target!.index];
    return { jumps, high: high > jumps ? high : undefined };
  }
}
export const origin = new Origin();
