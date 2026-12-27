/** Porta sulla mappa la rotta verso i mercati scelti. */
import { go } from '../../app/router.svelte.ts';
import { route } from '../../lib/state/route.svelte.ts';
import { view } from '../explore/view.svelte.ts';
import type { Buyer } from './find-buyers.ts';

export function travelTo({ stops }: Buyer, origin: number): void {
  const targets = stops.map((s) => s.system.index).filter((index, i) => i > 0 || index !== origin);
  if (!targets.length) return;
  route.goTo(targets[0], origin);
  for (const next of targets.slice(1)) route.extend(next);
  view.focus(route.path);
  go('explore');
}
