/** Avvisa quando qualcuno muore lungo il tratto di rotta ancora da percorrere, e ricontrolla il ritorno. */
import { t } from '../lib/i18n/index.ts';
import { game } from '../lib/state/game.svelte.ts';
import { intel } from '../lib/state/intel.svelte.ts';
import { notify } from '../lib/state/notices.svelte.ts';
import { route } from '../lib/state/route.svelte.ts';

const FRESH = 15 * 60_000;

export function watchRoute(): () => void {
  return intel.onKill((kill) => {
    const system = game.graph.get(kill.systemId);
    if (!system || Date.now() - kill.time > FRESH) return;
    const distance = route.remaining.indexOf(system.index);
    if (distance < 0) return;
    const where = distance === 0 ? t.route.inYourSystem : t.route.jumpsAway(distance);
    notify(t.route.destroyed(game.typeName(kill.victimShip), system.name, where), 'bad', 'kill');
    route.review();
  });
}
