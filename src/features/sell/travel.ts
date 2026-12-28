/** Porta sulla mappa la rotta verso i mercati scelti. */
import { go } from '../../app/router.svelte.ts';
import { route } from '../../lib/state/route.svelte.ts';
import { view } from '../explore/view.svelte.ts';

export function travelTo({ stops }: { stops: { system: { index: number } }[] }, origin: number): void {
  // Due mercati nello stesso sistema sono una tappa sola.
  const targets = stops.map((s) => s.system.index).filter((index, i, all) => index !== (i ? all[i - 1] : origin));
  if (!targets.length) return;
  route.goTo(targets[0], origin, 'cargo');
  for (const next of targets.slice(1)) route.extend(next);
  view.focus(route.path);
  go('explore');
}
