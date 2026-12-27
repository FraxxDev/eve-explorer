/** Punteggio di sicurezza 0-100 di un sistema, con i motivi in chiaro. */
import { EXPLORER_VICTIMS } from '../config.ts';
import type { Band } from './graph.ts';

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
  npc: boolean;
}

export interface RiskInput {
  band: Band;
  activity: Activity;
  kills: Kill[];
  /** false se le kill delle ultime 24h non sono ancora state scaricate. */
  killsLoaded: boolean;
  gates: number;
  playerSov: boolean;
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

  const older = pvp.filter((k) => now - k.time > HOUR);
  const decayed = older.reduce((sum, k) => sum + Math.exp(-(now - k.time) / (8 * HOUR)), 0);
  danger(Math.min(20, decayed * 5), `${older.length} kill PvP nelle ultime 24 ore`);

  const explorers = pvp.filter((k) => EXPLORER_VICTIMS.has(k.victimShip)).length;
  danger(Math.min(18, explorers * 9), `${explorers} ${explorers === 1 ? 'nave' : 'navi'} da exploration perse in 24 ore`);

  const campSuspected = isCamped(pvp, now);
  if (campSuspected) danger(28, 'Possibile camp: più kill allo stesso gate');

  if (!lawful && activity.jumps > 3) penalty(Math.min(22, 4 * Math.log2(activity.jumps / 3)), `Traffico: ${activity.jumps} salti nell'ultima ora`);
  if (!lawful) penalty(Math.min(10, activity.npcKills / 60), `Residenti attivi: ${activity.npcKills} NPC uccisi nell'ultima ora`);
  if (input.pilots) penalty(Math.min(48, input.pilots * 14), `${input.pilots} piloti visti sulla mappa in gioco`);
  if (input.incursion) penalty(30, 'Incursione Sansha in corso');
  if (input.playerSov) penalty(4, 'Territorio di un\'alleanza di giocatori');
  if (!lawful && input.gates === 1) penalty(4, 'Vicolo cieco: un solo gate di uscita');

  const total = reasons.reduce((sum, r) => sum + r.points, 0);
  const score = Math.max(0, 100 + total);
  if (input.pilots === 0) reasons.push({ points: 0, text: 'Nessun pilota visto sulla mappa in gioco' });
  if (!input.killsLoaded) reasons.push({ points: 0, text: 'Kill delle 24 ore non ancora scaricate' });
  return { score, level: levelOf(score), reasons, campSuspected, recentKills: last30 };
}
