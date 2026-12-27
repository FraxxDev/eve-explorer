/** Gate per cui il giocatore ha già salvato nel gioco un punto a oltre 500 km. CCP non lo comunica: lo segna lui. */
import type { StarSystem } from '../domain/graph.ts';
import { settings } from './settings.svelte.ts';

const key = (from: StarSystem, to: StarSystem) => `${from.id}>${to.id}`;

export const hasPerch = (from: StarSystem, to: StarSystem): boolean => settings.perches.includes(key(from, to));

export function setPerch(from: StarSystem, to: StarSystem, saved: boolean): void {
  const others = settings.perches.filter((k) => k !== key(from, to));
  settings.perches = saved ? [...others, key(from, to)] : others;
}
