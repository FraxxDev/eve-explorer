/** Collegamenti wormhole di Thera e Turnur e tempeste metaliminali, segnalati da EVE-Scout. */
import { EVE_SCOUT } from '../config.ts';
import { cached } from '../db.ts';
import { readStorms, type Storm } from '../domain/storms.ts';
import { request } from './http.ts';

export interface HubConnection {
  hubId: number;
  systemId: number;
  /** Firma da scansionare nel sistema esterno. */
  signature: string;
  hoursLeft: number;
  maxShip: string;
}

export const hubConnections = () => cached<HubConnection[]>('evescout', 5 * 60_000, async () => {
  const rows: any[] = await (await request(EVE_SCOUT)).json();
  return rows
    .filter((r) => r.signature_type === 'wormhole' && r.completed && r.in_system_id < 31_000_000 && r.remaining_hours > 0)
    .map((r) => ({ hubId: r.out_system_id, systemId: r.in_system_id, signature: r.in_signature, hoursLeft: r.remaining_hours, maxShip: r.max_ship_size }));
});

const OBSERVATIONS = new URL('observations', EVE_SCOUT).href;
/** Se non risponde si va avanti senza: chi pianifica un giro non deve aspettare. */
const STORM_TIMEOUT = 8000;

/** Le tempeste si spostano una volta al giorno al massimo: mezz'ora di cache basta. */
export const stormReports = () => cached<Storm[]>('evescout-storms', 30 * 60_000, async () =>
  readStorms(await (await request(OBSERVATIONS, { signal: AbortSignal.timeout(STORM_TIMEOUT) }, 0)).json(), Date.now()));
