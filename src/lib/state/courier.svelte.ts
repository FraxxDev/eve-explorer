/** Invio della rotta al gioco. */
import { sendRoute } from '../api/character.ts';
import { game } from './game.svelte.ts';
import { notify, notifyError } from './notices.svelte.ts';
import { pilot } from './pilot.svelte.ts';
import { route } from './route.svelte.ts';

class Courier {
  sending = $state(false);
  /** Ultima rotta inviata, per non ripeterla. */
  sent = $state.raw<number[] | undefined>();

  async send(): Promise<void> {
    if (!pilot.access || this.sending) return;
    this.sending = true;
    this.sent = route.path;
    try {
      // Ogni sistema è un waypoint: il gioco segue esattamente questo percorso.
      await sendRoute(pilot.access, route.remaining.slice(1).map((i) => game.graph.systems[i].id));
      notify('Rotta impostata nel gioco', 'good');
    } catch (error) {
      notifyError(error, 'Invio della rotta');
    } finally {
      this.sending = false;
    }
  }
}

export const courier = new Courier();
