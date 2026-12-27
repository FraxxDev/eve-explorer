/** Invio della rotta al gioco. */
import { sendRoute } from '../api/character.ts';
import { firstLeg } from '../domain/homing.ts';
import { game } from './game.svelte.ts';
import { notify, notifyError } from './notices.svelte.ts';
import { pilot } from './pilot.svelte.ts';
import { route } from './route.svelte.ts';

class Courier {
  sending = $state(false);
  /** Ultima rotta inviata, per non ripeterla. */
  sent = $state.raw<number[] | undefined>();

  /** Punto della rotta fino a cui il gioco ha i waypoint. */
  private upTo = $state(Infinity);

  /** Il pilota ha finito il tratto inviato, ma la rotta continua. */
  get needsMore(): boolean {
    return this.sent === route.path && route.progress >= this.upTo && route.remaining.length > 1;
  }

  async send(): Promise<void> {
    if (!pilot.access || this.sending) return;
    this.sending = true;
    this.sent = route.path;
    this.upTo = Infinity;
    const { systems } = game.graph;
    const leg = firstLeg(route.remaining);
    const end = route.progress + leg.length;
    const partial = leg.length < route.remaining.length - 1;
    try {
      // Ogni sistema è un waypoint: il gioco segue esattamente questo percorso.
      await sendRoute(pilot.access, pilot.systemId ?? systems[route.remaining[0]].id, leg.map((i) => systems[i].id));
      if (partial) this.upTo = end;
      notify(partial ? `Rotta impostata fino a ${systems[leg.at(-1)!].name}. Il resto parte da solo quando ci arrivi, con l'app aperta` : 'Rotta impostata nel gioco', 'good');
    } catch (error) {
      notifyError(error, 'Invio della rotta');
    } finally {
      this.sending = false;
    }
  }
}

export const courier = new Courier();
