/** Luoghi salvati dall'utente: un nome a scelta per un sistema. Stanno nelle preferenze. */
import type { StarSystem } from '../domain/graph.ts';
import { game } from './game.svelte.ts';
import { settings } from './settings.svelte.ts';

export interface Place {
  systemId: number;
  name: string;
}

export const MAX_NAME = 24;

export const placeName = (system: StarSystem): string | undefined => settings.places.find((p) => p.systemId === system.id)?.name;

/** Nome del sistema, preceduto da quello scelto dall'utente se c'è. */
export function labelOf(system: StarSystem): string {
  const name = placeName(system);
  return name ? `${name} · ${system.name}` : system.name;
}

export const removePlace = (system: StarSystem): void => {
  settings.places = settings.places.filter((p) => p.systemId !== system.id);
};

export function savePlace(system: StarSystem, name: string): void {
  const place = { systemId: system.id, name: name.trim().slice(0, MAX_NAME) || system.name };
  const known = settings.places.some((p) => p.systemId === system.id);
  settings.places = known ? settings.places.map((p) => (p.systemId === system.id ? place : p)) : [...settings.places, place];
}

/** Sistemi salvati il cui nome contiene il testo; tutti se il testo è vuoto. */
export function findPlaces(text = ''): StarSystem[] {
  const query = text.trim().toLowerCase();
  return settings.places.filter((p) => p.name.toLowerCase().includes(query)).flatMap((p) => game.graph.get(p.systemId) ?? []);
}
