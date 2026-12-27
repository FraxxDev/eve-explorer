/** API CCP del personaggio collegato. Ogni funzione riceve chi fornisce il token. */
import type { EsiFitting } from '@eveshipfit/dogma-engine';
import { esi } from './esi.ts';

export interface Access {
  characterId: number;
  token: () => Promise<string>;
}

async function call<T>(access: Access, path: string, init: RequestInit = {}): Promise<T> {
  const headers = { ...init.headers, Authorization: `Bearer ${await access.token()}` };
  const response = await esi(path, { ...init, headers });
  return response.status === 204 ? (undefined as T) : response.json();
}

const post = (body: unknown): RequestInit => ({
  method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' },
});

const of = (a: Access) => `/characters/${a.characterId}`;

export const getLocation = async (a: Access) => (await call<{ solar_system_id: number }>(a, `${of(a)}/location`)).solar_system_id;

export const getShip = (a: Access) => call<{ ship_item_id: number; ship_name: string; ship_type_id: number }>(a, `${of(a)}/ship`);

export const getWallet = (a: Access) => call<number>(a, `${of(a)}/wallet`);

export async function getSkills(a: Access): Promise<Record<number, number>> {
  const { skills } = await call<{ skills: { skill_id: number; active_skill_level: number }[] }>(a, `${of(a)}/skills`);
  return Object.fromEntries(skills.map((s) => [s.skill_id, s.active_skill_level]));
}

export const getFittings = (a: Access) => call<(EsiFitting & { fitting_id: number })[]>(a, `${of(a)}/fittings`);

export const saveFitting = (a: Access, fitting: EsiFitting) =>
  call<{ fitting_id: number }>(a, `${of(a)}/fittings`, post({ description: '', ...fitting }));

/** Contenuto della stiva della nave attuale (CCP lo aggiorna ogni ora). */
export async function getCargo(a: Access): Promise<{ typeId: number; quantity: number }[]> {
  const { ship_item_id } = await getShip(a);
  const cargo: { typeId: number; quantity: number }[] = [];
  for (let page = 1; ; page++) {
    const rows = await call<any[]>(a, `${of(a)}/assets?page=${page}`);
    for (const r of rows) {
      if (r.location_id === ship_item_id && r.location_flag === 'Cargo') cargo.push({ typeId: r.type_id, quantity: r.quantity });
    }
    if (rows.length < 1000) return cargo;
  }
}

/** Tempo lasciato al gioco per svuotare la vecchia rotta. */
const CLEAR_PAUSE = 500;

/**
 * Sostituisce la rotta nel client di gioco, un waypoint alla volta. Il gioco rifiuta una destinazione già
 * presente nella vecchia rotta, anche se gli si chiede di cancellarla: prima la si svuota puntando al
 * sistema in cui si trova il pilota, l'unico modo offerto dalle API (github.com/esi/esi-issues/issues/271).
 */
export async function sendRoute(a: Access, here: number, systemIds: number[]): Promise<void> {
  const waypoint = (id: number, clear: boolean) => {
    const query = new URLSearchParams({ destination_id: String(id), add_to_beginning: 'false', clear_other_waypoints: String(clear) });
    return call(a, `/ui/autopilot/waypoint?${query}`, { method: 'POST' });
  };
  await waypoint(here, true);
  await new Promise((done) => setTimeout(done, CLEAR_PAUSE));
  for (const id of systemIds) await waypoint(id, false);
}
