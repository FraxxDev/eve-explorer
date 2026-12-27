/** Nome e sistema di stazioni e strutture, per id. */
import { getStructure } from '../api/character.ts';
import { stationNames } from '../api/esi.ts';
import { HttpError, pool } from '../api/http.ts';
import { loadInteriors } from '../data/interiors.ts';
import { cached } from '../db.ts';
import { t } from '../i18n/index.ts';
import { game } from './game.svelte.ts';
import { pilot } from './pilot.svelte.ts';

export interface Spot {
  name: string;
  /** Assente se è una struttura che non si può leggere. */
  systemId?: number;
}

export const isStation = (id: number): boolean => id >= 60_000_000 && id < 64_000_000;
const isSystem = (id: number): boolean => id >= 30_000_000 && id < 33_000_000;
/** I nomi si chiedono a gruppi: CCP ne accetta al massimo 1000. */
const BATCH = 500;
const DAY = 24 * 60 * 60_000;

let systems: Promise<Map<number, number>> | undefined;
/** Sistema di ogni stazione NPC. */
const stationSystems = () => (systems ??= loadInteriors().then((all) =>
  new Map(Object.entries(all).flatMap(([system, { stations }]) => stations.map(([id]): [number, number] => [id, Number(system)])))).catch((error) => {
  systems = undefined;
  throw error;
}));

/** Una struttura di giocatori si legge solo con il permesso, e se si può attraccare. */
async function structure(id: number): Promise<Spot> {
  const { access, session } = pilot;
  const unknown = { name: t.ui.structure };
  if (!access || !pilot.can('esi-universe.read_structures.v1')) return unknown;
  return cached<Spot>(`structure:${session!.characterId}:${id}`, DAY, async () => {
    try {
      const { name, solar_system_id } = await getStructure(access, id);
      return { name, systemId: solar_system_id };
    } catch (error) {
      // 403 e 404 sono risposte definitive: chiedere di nuovo consumerebbe solo il limite di errori di CCP.
      if (error instanceof HttpError && (error.status === 403 || error.status === 404)) return unknown;
      throw error;
    }
  }).catch(() => unknown);
}

export async function locate(ids: Iterable<number>): Promise<Map<number, Spot>> {
  const found = new Map<number, Spot>();
  const list = [...new Set(ids)];
  for (const id of list.filter(isSystem)) found.set(id, { name: game.graph.get(id)?.name ?? `#${id}`, systemId: id });
  const stations = list.filter(isStation);
  if (stations.length) {
    const where = await stationSystems();
    for (let i = 0; i < stations.length; i += BATCH) {
      const batch = stations.slice(i, i + BATCH);
      // Senza nome resta il sistema.
      const names = await stationNames(batch).catch((): Record<number, string> => ({}));
      for (const id of batch) found.set(id, { name: names[id] ?? game.graph.get(where.get(id) ?? 0)?.name ?? `#${id}`, systemId: where.get(id) });
    }
  }
  const others = list.filter((id) => !found.has(id));
  const spots = await pool(others, 4, structure);
  others.forEach((id, i) => found.set(id, spots[i]));
  return found;
}
