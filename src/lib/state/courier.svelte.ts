/** Invio della rotta al gioco. */
import { t } from '../i18n/index.ts';
import { sendRoute } from '../api/character.ts';
import { clearOf, directOf, nextLeg } from '../domain/homing.ts';
import { game } from './game.svelte.ts';
import { notify, notifyError } from './notices.svelte.ts';
import { pilot } from './pilot.svelte.ts';
import { route } from './route.svelte.ts';
import { settings } from './settings.svelte.ts';

class Courier {
  sending = $state(false);
  /** Ultima rotta inviata, per non ripeterla. */
  sent = $state.raw<number[] | undefined>();

  /** Salti in fondo alla rotta che il gioco non ha ancora: contati dalla fine, perché l'inizio cambia se l'autopilota passa da un'altra strada. */
  private left = $state(0);

  /** Il pilota ha finito il tratto inviato, ma la rotta continua. */
  get needsMore(): boolean {
    return this.left > 0 && this.sent === route.trip && route.remaining.length - 1 <= this.left;
  }

  async send(): Promise<void> {
    if (!pilot.access || this.sending) return;
    this.sending = true;
    this.sent = route.trip;
    this.left = 0;
    const { systems } = game.graph;
    const { auto, remaining } = route;
    const avoided = route.avoided();
    const clear = clearOf(game.graph, avoided, settings.autopilot);
    const direct = settings.roads === 'fast' ? directOf(game.graph, avoided, settings.autopilot) : () => true;
    const { waypoints, jumps } = nextLeg(remaining, auto && { ...auto, clear: (from, to) => clear(from, to) && direct(from, to) });
    const left = remaining.length - 1 - jumps;
    const end = systems[remaining[jumps]];
    try {
      await sendRoute(pilot.access, pilot.systemId ?? systems[remaining[0]].id, waypoints.map((i) => systems[i].id));
      this.left = left;
      const border = auto?.joined(remaining[jumps - 1], remaining[jumps]) ? t.route.border(systems[remaining[jumps + 1]]?.band === 'low' ? 'lowsec' : 'nullsec') : '';
      notify(left ? t.route.sentPartial(end.name, border) : t.route.sent, 'good');
    } catch (error) {
      notifyError(error, t.route.sendingRoute);
    } finally {
      this.sending = false;
    }
  }
}

export const courier = new Courier();
