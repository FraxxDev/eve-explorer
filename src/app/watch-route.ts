/** Avvisa quando qualcuno muore lungo il tratto di rotta ancora da percorrere, e ricontrolla il ritorno. */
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
    const where = distance === 0 ? 'nel tuo sistema' : `a ${distance} salti da te`;
    notify(`${game.typeName(kill.victimShip)} distrutta in ${system.name}, ${where}`, 'bad');
    route.review();
  });
}
