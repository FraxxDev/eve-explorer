/** Dati dei wormhole, scaricati una volta sola e condivisi tra Siti ed Esplora. */
import { loadWormholes } from '../../lib/data/wormholes.ts';
import { Wormholes } from '../../lib/domain/wormholes.ts';

class WormholeState {
  data = $state<Wormholes>();
  failure = $state<string>();
  private started = false;

  /** Da chiamare quando i dati servono: la prima volta li scarica. */
  need(): void {
    if (this.started) return;
    this.started = true;
    loadWormholes().then((d) => (this.data = new Wormholes(d))).catch((error: Error) => {
      this.started = false;
      this.failure = error.message;
    });
  }
}

export const wormholes = new WormholeState();
