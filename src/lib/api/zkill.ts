/** Kill delle ultime 24 ore da zKillboard e feed in tempo reale R2Z2. */
import { R2Z2, ZKILL } from '../config.ts';
import { cached } from '../db.ts';
import { hasPirates, type Kill } from '../domain/risk.ts';
import { HttpError, request, sleep } from './http.ts';

const HOUR = 3_600_000;
const PAGE_SIZE = 200;
const MAX_PAGES = 5;
/** zKillboard chiede di distanziare le richieste. */
const SPACING = 1100;

function toKill(id: number, esi: any, zkb: any): Kill {
  return {
    id, time: Date.parse(esi.killmail_time), systemId: esi.solar_system_id,
    victimShip: esi.victim?.ship_type_id ?? 0, attackers: esi.attackers?.length ?? zkb.attackerCount ?? 0,
    locationId: zkb.locationID ?? 0, value: zkb.totalValue ?? 0, npc: !!zkb.npc, pirates: !!zkb.npc && hasPirates(esi.attackers ?? []),
  };
}

let nextStart = 0;
/** Distanzia l'inizio delle richieste: una risposta lenta non blocca le altre. */
async function spaced<T>(job: () => Promise<T>): Promise<T> {
  const start = Math.max(Date.now(), nextStart);
  nextStart = start + SPACING;
  await sleep(start - Date.now());
  return job();
}

export const regionKills = (region: number) => cached<Kill[]>(`kills:${region}`, HOUR, async () => {
  const kills: Kill[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const rows: any[] = await spaced(async () => (await request(`${ZKILL}/kills/regionID/${region}/pastSeconds/86400/page/${page}/`)).json());
    kills.push(...rows.map((r) => toKill(r.killmail_id, r, r.zkb)));
    if (rows.length < PAGE_SIZE) break;
  }
  return kills;
});

const EDGE_WAIT = 6500;
const STEP_WAIT = 150;

/** Segue il feed live finché `signal` non viene annullato. */
export async function followLiveKills(onKill: (kill: Kill) => void, onState: (live: boolean) => void, signal: AbortSignal): Promise<void> {
  let backoff = 30_000;
  while (!signal.aborted) {
    try {
      let sequence: number = (await (await request(`${R2Z2}/sequence.json`, { cache: 'no-store' }, 0)).json()).sequence;
      onState(true);
      while (!signal.aborted) {
        const response = await fetch(`${R2Z2}/${sequence}.json`, { signal });
        if (response.status === 404) {
          await sleep(EDGE_WAIT);
          continue;
        }
        if (!response.ok) throw new HttpError(response.status, R2Z2);
        const data = await response.json();
        onKill(toKill(data.killmail_id, data.esi, data.zkb));
        backoff = 30_000;
        sequence++;
        await sleep(STEP_WAIT);
      }
    } catch {
      if (signal.aborted) return;
      onState(false);
      await sleep(backoff);
      backoff = Math.min(backoff * 2, 15 * 60_000);
    }
  }
}
