/** Memoria dei sistemi visitati. Sta nelle preferenze, come i luoghi salvati. */
import { recent, withoutVisit, withVisit } from '../domain/visits.ts';
import { game } from './game.svelte.ts';
import { settings } from './settings.svelte.ts';

/** Quando ci sei stato, se la visita vale ancora. */
export const visitedAt = (id: number): number | undefined => recentVisits().find((v) => v.id === id)?.time;

export const recentVisits = () => (settings.visitMode === 'off' ? [] : recent(settings.visits, settings.visitHours, Date.now()));

export function markVisited(id: number): void {
  if (settings.visitMode !== 'off') settings.visits = withVisit(settings.visits, id, Date.now());
}

export function forgetVisit(id: number): void {
  settings.visits = withoutVisit(settings.visits, id);
}

/** Sistemi che il pianificatore non deve riproporre. */
export const visitedIndexes = (): Set<number> => new Set(recentVisits().flatMap((v) => game.graph.get(v.id)?.index ?? []));
