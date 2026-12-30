/** Kill delle ultime 24 ore da zKillboard e feed in tempo reale R2Z2. */
import { R2Z2, ZKILL } from '../config.ts';
import { cached, db } from '../db.ts';
import { blocked, edgeWait, nextRequest, type FeedState } from '../domain/live-feed.ts';
import { hasPirates, type Kill } from '../domain/risk.ts';
import { HttpError, request, sleep } from './http.ts';
import { t } from '../i18n/index.ts';

const HOUR = 3_600_000;
const PAGE_SIZE = 200;
const MAX_PAGES = 5;
/** zKillboard chiede di distanziare le richieste. */
const SPACING = 1100;

/** Navi e armi diverse usate dagli attaccanti. */
const kitOf = (attackers: any[]): number[] =>
  [...new Set(attackers.flatMap((a) => [a.ship_type_id, a.weapon_type_id]).filter((type): type is number => typeof type === 'number' && type > 0))];

/** Alleanze diverse tra gli attaccanti, per sapere chi combatte in uno scontro. */
const alliancesOf = (attackers: any[]): number[] =>
  [...new Set(attackers.map((a) => a.alliance_id).filter((id): id is number => typeof id === 'number' && id > 0))];

function toKill(id: number, esi: any, zkb: any): Kill {
  const npc = !!zkb.npc;
  return {
    id, time: Date.parse(esi.killmail_time), systemId: esi.solar_system_id,
    victimShip: esi.victim?.ship_type_id ?? 0, attackers: esi.attackers?.length ?? zkb.attackerCount ?? 0,
    locationId: zkb.locationID ?? 0, value: zkb.totalValue ?? 0, npc, pirates: npc && hasPirates(esi.attackers ?? []),
    ...(npc ? {} : { kit: kitOf(esi.attackers ?? []), victimAlliance: esi.victim?.alliance_id, alliances: alliancesOf(esi.attackers ?? []) }),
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

const STEP_WAIT = 150;
const RETRY_WAIT = 60_000;
const FEED = 'live-feed';

/** Attesa che finisce subito se si smette di seguire. */
const pause = (ms: number, signal: AbortSignal) => new Promise<void>((resolve) => {
  if (signal.aborted) return resolve();
  const timer = setTimeout(done, ms);
  function done() {
    clearTimeout(timer);
    signal.removeEventListener('abort', done);
    resolve();
  }
  signal.addEventListener('abort', done);
});

/**
 * Segue le kill in diretta finché `signal` non viene annullato. Chiede i dati una scheda sola e li passa
 * alle altre: per zKillboard contano tutte insieme.
 */
export async function followLiveKills(onKill: (kill: Kill) => void, onState: (live: boolean) => void, signal: AbortSignal): Promise<void> {
  const others = new BroadcastChannel(FEED);
  others.onmessage = ({ data }) => (typeof data === 'boolean' ? onState(data) : onKill(data));
  signal.addEventListener('abort', () => others.close());
  const tell = (live: boolean) => {
    onState(live);
    if (!signal.aborted) others.postMessage(live);
  };
  await navigator.locks.request(FEED, { signal }, () => readFeed((kill) => {
    onKill(kill);
    if (!signal.aborted) others.postMessage(kill);
  }, tell, signal)).catch((error) => {
    if (!signal.aborted) throw error;
  });
}

async function readFeed(onKill: (kill: Kill) => void, onState: (live: boolean) => void, signal: AbortSignal): Promise<void> {
  let state = (await db.get<FeedState>('cache', FEED)) ?? {};
  const save = (next: FeedState) => db.set('cache', FEED, (state = next));
  let misses = 0;
  while (!signal.aborted) {
    const next = nextRequest(state, Date.now());
    if (typeof next === 'object') {
      onState(false);
      await pause(next.wait, signal);
      continue;
    }
    try {
      if (next === 'pointer') {
        await save({ ...state, pointerAt: Date.now() });
        const { sequence } = await read(`${R2Z2}/sequence.json`, signal) ?? {};
        if (!sequence) throw new Error(t.data.noAnswer('zKillboard'));
        // Il puntatore resta un po' indietro: non si rilegge ciò che si è già visto.
        await save({ ...state, sequence: Math.max(sequence, state.sequence ?? 0), at: Date.now() });
        continue;
      }
      const data = await read(`${R2Z2}/${state.sequence}.json`, signal);
      onState(true);
      if (!data) {
        await pause(edgeWait(++misses), signal);
        continue;
      }
      misses = 0;
      onKill(toKill(data.killmail_id, data.esi, data.zkb));
      await save({ ...state, sequence: state.sequence! + 1, at: Date.now(), blocks: 0 });
      await pause(STEP_WAIT, signal);
    } catch (error) {
      if (signal.aborted) return;
      onState(false);
      if (error instanceof Blocked) await save(blocked(state, Date.now(), error.retryAfter));
      else await pause(RETRY_WAIT, signal);
    }
  }
}

class Blocked extends Error {
  readonly retryAfter: number;
  constructor(retryAfter: number) {
    super(t.data.feedPause);
    this.retryAfter = retryAfter;
  }
}

/** Dati della diretta, o undefined se non ci sono ancora. Nessun nuovo tentativo qui: lo decide `readFeed`. */
async function read(url: string, signal: AbortSignal): Promise<any> {
  const response = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]) });
  if (response.status === 404) return undefined;
  if (response.status === 429) throw new Blocked(Number(response.headers.get('Retry-After')) * 1000 || 0);
  if (!response.ok) throw new HttpError(response.status, url);
  return response.json();
}
