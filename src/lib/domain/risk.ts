/** Punteggio di sicurezza 0-100 di un sistema, con i motivi in chiaro. */
import { EXPLORER_VICTIMS, PIRATE_CORPS, PIRATE_FACTIONS } from '../config.ts';
import type { Band, StarGraph } from './graph.ts';

export interface Activity {
  jumps: number;
  shipKills: number;
  podKills: number;
  npcKills: number;
}

export interface Kill {
  id: number;
  /** Millisecondi epoch. */
  time: number;
  systemId: number;
  victimShip: number;
  attackers: number;
  /** Gate, stazione o altro oggetto più vicino. */
  locationId: number;
  value: number;
  /** Uccisa solo da NPC. */
  npc: boolean;
  /** Uccisa solo da NPC, e tra loro c'erano pirati. */
  pirates?: boolean;
}

export interface Nearby {
  /** Navi distrutte nell'ultima ora entro NEAR_JUMPS salti. */
  kills: number;
  /** Le stesse, pesate per distanza e aggiunte a quelle più vecchie. */
  heat: number;
}

export interface RiskInput {
  band: Band;
  activity: Activity;
  kills: Kill[];
  /** false se le kill delle ultime 24h non sono ancora state scaricate. */
  killsLoaded: boolean;
  gates: number;
  /** Pericolo che arriva dai sistemi vicini (vedi `spreadHeat`). */
  nearby?: Nearby;
  playerSov: boolean;
  /** Sistema wormhole: CCP non pubblica traffico e la local non mostra chi c'è. */
  blind?: boolean;
  incursion: boolean;
  /** Piloti letti dal giocatore sulla mappa in gioco (ultimi 30 minuti). */
  pilots?: number;
  now: number;
}

export interface RiskReason {
  text: string;
  points: number;
}

export type RiskLevel = 'safe' | 'caution' | 'danger';

export interface Risk {
  score: number;
  level: RiskLevel;
  reasons: RiskReason[];
  campSuspected: boolean;
  recentKills: number;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
/** In highsec CONCORD punisce chi attacca: a parità di kill il rischio è molto minore. */
const PVP_WEIGHT: Record<Band, number> = { high: 0.35, low: 0.9, null: 1 };
/**
 * Peso di una kill a 1, 2 e 3 salti. Misurato su 8.400 kill di 24 ore (27/12/2026): in un sistema
 * quieto da 6 ore, una kill a 1 salto nell'ultima ora rende da 6 a 7 volte più probabile che
 * qualcuno muoia lì nei 30 minuti dopo; a 2 e 3 salti da 1,5 a 3 volte.
 */
const NEAR_WEIGHTS = [1, 0.5, 0.35];
export const NEAR_JUMPS = NEAR_WEIGHTS.length;
/** Quanto conta una kill più vecchia di un'ora rispetto a una fresca. */
const OLDER = 0.3;
/**
 * Per quanto segnalare un gate dove i pirati NPC hanno ucciso qualcuno. È solo un avviso, senza punti:
 * in una settimana, in 3 regioni (27/12/2026), 21 vittime su 26 erano navette, capsule o navi iniziali.
 * Dice chi volava senza guardare, non quanto rischia chi controlla il gate. Dopo 8 ore non si è mai ripetuto.
 */
const AMBUSH_HOURS = 8;
const isStargate = (id: number) => id >= 50_000_000 && id < 60_000_000;

export function levelOf(score: number): RiskLevel {
  if (score >= 75) return 'safe';
  return score >= 50 ? 'caution' : 'danger';
}

/** Vero se almeno due navi sono morte allo stesso gate nelle ultime due ore. */
export function isCamped(kills: Kill[], now: number): boolean {
  const perGate = new Map<number, number>();
  for (const k of kills) {
    if (k.npc || now - k.time > 2 * HOUR || !isStargate(k.locationId)) continue;
    perGate.set(k.locationId, (perGate.get(k.locationId) ?? 0) + 1);
  }
  return Math.max(0, ...perGate.values()) >= 2;
}

interface Attacker {
  faction_id?: number;
  corporation_id?: number;
}

export const hasPirates = (attackers: Attacker[]): boolean =>
  attackers.some((a) => PIRATE_FACTIONS.has(a.faction_id ?? 0) || PIRATE_CORPS.has(a.corporation_id ?? 0));

/** Navi uccise da poco dai pirati NPC vicino a un gate. */
export const ambushes = (kills: Kill[], now: number): Kill[] =>
  kills.filter((k) => k.pirates && isStargate(k.locationId) && now - k.time <= AMBUSH_HOURS * HOUR);

const decay = (kills: Kill[], now: number) => kills.reduce((sum, k) => sum + Math.exp(-(now - k.time) / (8 * HOUR)), 0);

/** Kill PvP di un sistema: quelle dell'ultima ora e il peso di quelle più vecchie. */
export function killHeat(kills: Kill[], activity: Activity, now: number): Nearby {
  const pvp = kills.filter((k) => !k.npc && now - k.time <= 24 * HOUR);
  const recent = Math.max(activity.shipKills, pvp.filter((k) => now - k.time <= HOUR).length);
  return { kills: recent, heat: recent + OLDER * decay(pvp.filter((k) => now - k.time > HOUR), now) };
}

/** Distribuisce le kill di ogni sistema su quelli raggiungibili in pochi salti: chi caccia si sposta. */
export function spreadHeat(graph: StarGraph, sources: Map<number, Nearby>): Map<number, Nearby> {
  const total = new Map<number, Nearby>();
  for (const [origin, { kills, heat }] of sources) {
    if (!kills && !heat) continue;
    const seen = new Set([origin]);
    let ring = [origin];
    for (const weight of NEAR_WEIGHTS) {
      ring = ring.flatMap((i) => graph.neighbours[i]).filter((i) => !seen.has(i) && seen.add(i));
      for (const i of ring) {
        const sum = total.get(i) ?? { kills: 0, heat: 0 };
        total.set(i, { kills: sum.kills + kills, heat: sum.heat + heat * weight });
      }
    }
  }
  return total;
}

export function assess(input: RiskInput): Risk {
  const { activity, now } = input;
  const reasons: RiskReason[] = [];
  const lawful = input.band === 'high';
  const penalty = (points: number, text: string) => {
    const rounded = Math.round(points);
    if (rounded > 0) reasons.push({ points: -rounded, text });
  };

  const danger = (points: number, text: string) => penalty(points * PVP_WEIGHT[input.band], text);

  const pvp = input.kills.filter((k) => !k.npc && now - k.time <= 24 * HOUR);
  const last30 = pvp.filter((k) => now - k.time <= 30 * MINUTE).length;
  const lastHour = pvp.filter((k) => now - k.time <= HOUR).length;
  const hourly = Math.max(activity.shipKills, lastHour);
  danger(Math.min(36, hourly * 14), `${hourly} ${hourly === 1 ? 'nave distrutta' : 'navi distrutte'} nell'ultima ora`);
  danger(Math.min(24, last30 * 14), `${last30} kill negli ultimi 30 minuti`);

  const { nearby } = input;
  if (nearby) danger(Math.min(30, 13 * Math.log1p(nearby.heat)), nearby.kills ? `${nearby.kills} ${nearby.kills === 1 ? 'nave distrutta' : 'navi distrutte'} entro ${NEAR_JUMPS} salti nell'ultima ora` : `Kill nelle ultime ore entro ${NEAR_JUMPS} salti`);

  const older = pvp.filter((k) => now - k.time > HOUR);
  const decayed = decay(older, now);
  danger(Math.min(20, decayed * 5), `${older.length} kill PvP nelle ultime 24 ore`);

  const explorers = pvp.filter((k) => EXPLORER_VICTIMS.has(k.victimShip)).length;
  danger(Math.min(18, explorers * 9), `${explorers} ${explorers === 1 ? 'nave' : 'navi'} da exploration perse in 24 ore`);

  const campSuspected = isCamped(pvp, now);
  if (campSuspected) danger(28, 'Possibile camp: più kill allo stesso gate');

  if (!lawful && activity.jumps > 3) penalty(Math.min(22, 4 * Math.log2(activity.jumps / 3)), `Traffico: ${activity.jumps} salti nell'ultima ora`);
  if (!lawful) penalty(Math.min(10, activity.npcKills / 60), `Residenti attivi: ${activity.npcKills} NPC uccisi nell'ultima ora`);
  if (input.pilots) penalty(Math.min(48, input.pilots * 14), `${input.pilots} piloti visti sulla mappa in gioco`);
  if (input.blind) penalty(25, 'Wormhole: traffico sconosciuto e local vuota');
  // Fuori dall'highsec i Sansha presidiano i gate e bloccano il warp: meglio girare al largo.
  if (input.incursion) penalty(lawful ? 30 : 55, lawful ? 'Incursione Sansha in corso' : 'Incursione Sansha: NPC ai gate che bloccano il warp');
  if (input.playerSov) penalty(4, 'Territorio di un\'alleanza di giocatori');
  if (!lawful && input.gates === 1) penalty(4, 'Vicolo cieco: un solo gate di uscita');

  const total = reasons.reduce((sum, r) => sum + r.points, 0);
  const score = Math.max(0, 100 + total);
  const byNpc = ambushes(input.kills, now).length;
  if (byNpc) reasons.push({ points: 0, text: `Avviso: pirati NPC a un gate, ${byNpc} ${byNpc === 1 ? 'perdita' : 'perdite'} in ${AMBUSH_HOURS} ore` });
  if (input.pilots === 0) reasons.push({ points: 0, text: 'Nessun pilota visto sulla mappa in gioco' });
  if (!input.killsLoaded) reasons.push({ points: 0, text: 'Kill delle 24 ore non ancora scaricate' });
  return { score, level: levelOf(score), reasons, campSuspected, recentKills: last30 };
}
