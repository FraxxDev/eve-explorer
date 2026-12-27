/** API pubbliche CCP: attività dei sistemi, sovranità, mercato. */
import { APP_AGENT, ESI, ESI_COMPAT_DATE } from '../config.ts';
import { cached } from '../db.ts';
import type { DayPrice, Order } from '../domain/market.ts';
import type { Activity } from '../domain/risk.ts';
import { pool, request } from './http.ts';

const MINUTE = 60_000;
const HEADERS = { 'X-Compatibility-Date': ESI_COMPAT_DATE, 'X-User-Agent': APP_AGENT };

export const esi = (path: string, init: RequestInit = {}) =>
  request(`${ESI}${path}`, { ...init, headers: { ...HEADERS, ...init.headers } });

const json = async <T>(path: string): Promise<T> => (await esi(path)).json();

export interface ActivitySnapshot {
  /** Quando CCP ha calcolato i dati. */
  updated: number;
  systems: Record<number, Activity>;
}

/** Salti e kill dell'ultima ora per ogni sistema. CCP li aggiorna ogni ora. */
export const systemActivity = () => cached<ActivitySnapshot>('activity', 5 * MINUTE, async () => {
  const [kills, jumps] = await Promise.all([esi('/universe/system_kills'), esi('/universe/system_jumps')]);
  const systems: Record<number, Activity> = {};
  const row = (id: number) => (systems[id] ??= { jumps: 0, shipKills: 0, podKills: 0, npcKills: 0 });
  for (const k of await kills.json()) Object.assign(row(k.system_id), { shipKills: k.ship_kills, podKills: k.pod_kills, npcKills: k.npc_kills });
  for (const j of await jumps.json()) row(j.system_id).jumps = j.ship_jumps;
  return { updated: Date.parse(kills.headers.get('Last-Modified') ?? '') || Date.now(), systems };
});

/** Sistemi rivendicati da alleanze di giocatori: id sistema → id alleanza. */
export const playerSovereignty = () => cached<Record<number, number>>('sovereignty', 60 * MINUTE, async () => {
  const { solar_systems } = await json<{ solar_systems: any[] }>('/sovereignty/systems');
  const owners: Record<number, number> = {};
  for (const s of solar_systems) {
    const alliance = s.claim?.alliance?.alliance_id ?? s.claim?.alliance_id;
    if (alliance) owners[s.solar_system_id] = alliance;
  }
  return owners;
});

export const incursionSystems = () => cached<number[]>('incursions', 10 * MINUTE, async () =>
  (await json<any[]>('/incursions')).flatMap((i) => i.infested_solar_systems));

/** Prezzi medi globali, usati come riferimento contro le offerte trappola. */
export const averagePrices = () => cached<Record<number, number>>('prices', 6 * 60 * MINUTE, async () =>
  Object.fromEntries((await json<any[]>('/markets/prices')).map((p) => [p.type_id, p.average_price ?? p.adjusted_price ?? 0])));

/** Prezzi usati da CCP per calcolare il costo dei lavori industriali. */
export const adjustedPrices = () => cached<Record<number, number>>('adjusted', 6 * 60 * MINUTE, async () =>
  Object.fromEntries((await json<any[]>('/markets/prices')).map((p) => [p.type_id, p.adjusted_price ?? 0])));

export interface CostIndex {
  manufacturing: number;
  reaction: number;
}

/** Quanto costa lavorare in ogni sistema: cresce dove si produce di più. */
export const costIndices = () => cached<Record<number, CostIndex>>('cost-indices', 60 * MINUTE, async () =>
  Object.fromEntries((await json<any[]>('/industry/systems')).map((s) => {
    const of = (activity: string): number => s.cost_indices.find((c: any) => c.activity === activity)?.cost_index ?? 0;
    return [s.solar_system_id, { manufacturing: of('manufacturing'), reaction: of('reaction') }];
  })));

export type Side = 'buy' | 'sell';

export const regionOrders = (region: number, type: number, side: Side) =>
  cached<Order[]>(`orders:${region}:${type}:${side}`, 5 * MINUTE, async () => {
    const path = `/markets/${region}/orders?type_id=${type}&order_type=${side}`;
    const first = await esi(path);
    const rows: any[] = await first.json();
    const pages = Number(first.headers.get('X-Pages') ?? 1);
    for (let page = 2; page <= pages; page++) rows.push(...await json<any[]>(`${path}&page=${page}`));
    return rows.map((o) => ({
      price: o.price, volume: o.volume_remain, minVolume: o.min_volume,
      station: o.location_id, systemId: o.system_id, range: o.range,
    }));
  });

/**
 * Ordini di più oggetti in più regioni, con concorrenza limitata.
 * Con `report` una richiesta fallita vale come "nessun ordine": un elenco lungo non si perde per una sola risposta.
 */
export async function ordersFor(regions: number[], types: number[], side: Side, report?: (ok: boolean) => void): Promise<Map<string, Order[]>> {
  const keys = regions.flatMap((region) => types.map((type) => ({ region, type })));
  const lists = await pool(keys, 12, async ({ region, type }) => {
    if (!report) return regionOrders(region, type, side);
    try {
      const orders = await regionOrders(region, type, side);
      report(true);
      return orders;
    } catch {
      report(false);
      return [];
    }
  });
  return new Map(keys.map(({ region, type }, i) => [`${region}:${type}`, lists[i]]));
}

/** Prezzi giornalieri degli ultimi 13 mesi circa. CCP li aggiorna una volta al giorno. */
export const priceHistory = (region: number, type: number) => cached<DayPrice[]>(`history:${region}:${type}`, 3 * 60 * MINUTE, async () =>
  (await json<any[]>(`/markets/${region}/history?type_id=${type}`)).map((d) => ({
    day: Date.parse(d.date), average: d.average, highest: d.highest, lowest: d.lowest, volume: d.volume,
  })));

/** Nomi di stazioni NPC, oggetti, personaggi e corporazioni, per id. CCP rifiuta tutto se un id non esiste. */
export const stationNames = (ids: number[]) => cached<Record<number, string>>(`stations:${[...ids].sort()}`, 24 * 60 * MINUTE, async () => {
  const response = await esi('/universe/names', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(ids) });
  return Object.fromEntries((await response.json() as { id: number; name: string }[]).map((s) => [s.id, s.name]));
});

export const allianceName = (id: number) => cached<string>(`alliance:${id}`, 7 * 24 * 60 * MINUTE, async () =>
  (await json<{ name: string; ticker: string }>(`/alliances/${id}`)).name);
