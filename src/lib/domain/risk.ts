/** Punteggio di sicurezza 0-100 di un sistema, con i motivi in chiaro. */
import { EXPLORER_VICTIMS, PIRATE_CORPS, PIRATE_FACTIONS } from '../config.ts';
import { t } from '../i18n/index.ts';
import { fightsIn, fightWeights, type Fight } from './battles.ts';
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
  /** Navi e armi degli attaccanti (id dei tipi), per riconoscere come catturano. */
  kit?: number[];
  /** Strumenti da cattura riconosciuti in `kit`: li aggiunge chi conosce i gruppi dei tipi (vedi `gearOf`). */
  gear?: Gear[];
  /** Alleanza della vittima. */
  victimAlliance?: number;
  /** Alleanze diverse tra gli attaccanti. */
  alliances?: number[];
}

/** Navi e armi che dicono come si cattura a un gate: bolle (dictor, HIC) o onde di danno senza aggancio. */
export type Gear = 'dictor' | 'hic' | 'smartbomb';
const GEAR_GROUPS: Record<string, Gear> = { Interdictor: 'dictor', 'Heavy Interdiction Cruiser': 'hic', 'Smart Bomb': 'smartbomb' };
export const GEARS: Gear[] = ['smartbomb', 'hic', 'dictor'];

/** Strumenti da cattura tra le navi e le armi degli attaccanti, nell'ordine di `GEARS`. */
export function gearOf(kit: number[], groupOf: (type: number) => string | undefined): Gear[] {
  const found = new Set(kit.map((type) => GEAR_GROUPS[groupOf(type) ?? '']));
  return GEARS.filter((g) => found.has(g));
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
  /** Tempesta elettrica: il cloak non si può accendere. */
  noCloak?: boolean;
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
  /** Scontro più recente nel sistema, nelle ultime 24 ore. */
  fight?: Fight;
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
/**
 * Finestra in cui una kill a un gate fa sospettare un camp. Misurato su 2.764 kill PvP di 24 ore in 10 regioni
 * nullsec (30/12/2026): dopo una kill a un gate, un'altra arriva tra 15 e 60 minuti nel 16% dei gate; dopo due kill
 * in due ore nel 21%; dopo una kill con smartbomb nel 50% (44% anche senza una seconda kill). Dictor e HIC invece
 * no: 15% se non c'era già un camp. Dicono come si è catturato, non che si continuerà: restano un avviso.
 */
const CAMP_HOURS = 2;

export function levelOf(score: number): RiskLevel {
  if (score >= 75) return 'safe';
  return score >= 50 ? 'caution' : 'danger';
}

/** Kill PvP a un gate nelle ultime due ore. */
const atGates = (kills: Kill[], now: number) => kills.filter((k) => !k.npc && now - k.time <= CAMP_HOURS * HOUR && isStargate(k.locationId));

/** Perché si sospetta un camp: più navi morte allo stesso gate nelle ultime due ore, o smartbomb usate a un gate. */
export function campCause(kills: Kill[], now: number): 'kills' | 'smartbomb' | undefined {
  const recent = atGates(kills, now);
  if (recent.some((k) => k.gear?.includes('smartbomb'))) return 'smartbomb';
  const perGate = new Map<number, number>();
  for (const k of recent) perGate.set(k.locationId, (perGate.get(k.locationId) ?? 0) + 1);
  return Math.max(0, ...perGate.values()) >= 2 ? 'kills' : undefined;
}

export const isCamped = (kills: Kill[], now: number): boolean => campCause(kills, now) !== undefined;

export interface GateGear {
  gear: Gear;
  /** Ultima kill con questo strumento, in millisecondi epoch. */
  time: number;
}

/** Strumenti da cattura usati a un gate nelle ultime due ore, dal più pericoloso, con l'ora dell'ultima volta. */
export function gearAt(kills: Kill[], gateId: number, now: number): GateGear[] {
  const last = new Map<Gear, number>();
  for (const k of atGates(kills, now)) {
    if (k.locationId !== gateId) continue;
    for (const g of k.gear ?? []) last.set(g, Math.max(last.get(g) ?? 0, k.time));
  }
  return GEARS.filter((g) => last.has(g)).map((gear) => ({ gear, time: last.get(gear)! }));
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

/** Peso delle kill, che cala col tempo. Le kill di uno scontro finito pesano meno (vedi `fightWeights`). */
const decay = (kills: Kill[], now: number, weights?: ReadonlyMap<number, number>) =>
  kills.reduce((sum, k) => sum + (weights?.get(k.id) ?? 1) * Math.exp(-(now - k.time) / (8 * HOUR)), 0);

/** Kill PvP di un sistema: quelle dell'ultima ora e il peso di quelle più vecchie. */
export function killHeat(kills: Kill[], activity: Activity, now: number): Nearby {
  const pvp = kills.filter((k) => !k.npc && now - k.time <= 24 * HOUR);
  const recent = Math.max(activity.shipKills, pvp.filter((k) => now - k.time <= HOUR).length);
  const weights = fightWeights(fightsIn(pvp, now));
  return { kills: recent, heat: recent + OLDER * decay(pvp.filter((k) => now - k.time > HOUR), now, weights) };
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
  const fights = fightsIn(pvp, now);
  const [fight] = fights;
  danger(Math.min(36, hourly * 14), fight?.ongoing ? t.domain.fightNow(fight.fleet, fight.kills) : t.domain.shipsLastHour(hourly));
  danger(Math.min(24, last30 * 14), t.domain.killsLast30(last30));

  const { nearby } = input;
  if (nearby) danger(Math.min(30, 13 * Math.log1p(nearby.heat)), nearby.kills ? t.domain.shipsNearby(nearby.kills, NEAR_JUMPS) : t.domain.olderNearby(NEAR_JUMPS));

  const older = pvp.filter((k) => now - k.time > HOUR);
  const weights = fightWeights(fights);
  const scattered = older.filter((k) => !weights.has(k.id));
  const loose = decay(scattered, now);
  const fought = decay(older.filter((k) => weights.has(k.id)), now, weights);
  const dayPoints = Math.min(20, (loose + fought) * 5);
  const fightPoints = fought ? dayPoints * fought / (loose + fought) : 0;
  const ended = fights.find((f) => !f.ongoing);
  if (ended) danger(fightPoints, t.domain.fightEnded(ended.fleet, ended.kills, Math.max(1, Math.round((now - ended.end) / HOUR))));
  danger(dayPoints - fightPoints, t.domain.pvpDay(scattered.length));

  const explorers = pvp.filter((k) => EXPLORER_VICTIMS.has(k.victimShip)).length;
  danger(Math.min(18, explorers * 9), t.domain.explorersLost(explorers));

  const cause = campCause(pvp, now);
  const campSuspected = cause !== undefined;
  if (cause) danger(28, cause === 'smartbomb' ? t.domain.smartbombCamp : t.domain.camp);

  if (!lawful && activity.jumps > 3) penalty(Math.min(22, 4 * Math.log2(activity.jumps / 3)), t.domain.traffic(activity.jumps));
  if (!lawful) penalty(Math.min(10, activity.npcKills / 60), t.domain.residents(activity.npcKills));
  if (input.pilots) penalty(Math.min(48, input.pilots * 14), t.domain.pilotsSeen(input.pilots));
  if (input.blind) penalty(25, t.domain.wormhole);
  // Fuori dall'highsec i Sansha presidiano i gate e bloccano il warp: meglio girare al largo.
  if (input.incursion) penalty(lawful ? 30 : 55, lawful ? t.domain.incursionHigh : t.domain.incursion);
  if (input.playerSov) penalty(4, t.domain.playerSov);
  if (!lawful && input.gates === 1) penalty(4, t.domain.deadEnd);

  const total = reasons.reduce((sum, r) => sum + r.points, 0);
  const score = Math.max(0, 100 + total);
  // Quanto pesi non è misurato: resta un avviso, senza punti.
  if (input.noCloak) reasons.push({ points: 0, text: t.domain.noCloak });
  const byNpc = ambushes(input.kills, now).length;
  if (byNpc) reasons.push({ points: 0, text: t.domain.ambush(byNpc, AMBUSH_HOURS) });
  // Le bolle esistono solo in nullsec. Non annunciano altre kill (vedi CAMP_HOURS): solo un avviso.
  const bubblers = atGates(input.kills, now).some((k) => k.gear?.some((g) => g !== 'smartbomb'));
  if (bubblers && input.band === 'null') reasons.push({ points: 0, text: t.domain.bubblers(CAMP_HOURS) });
  if (input.pilots === 0) reasons.push({ points: 0, text: t.domain.noPilots });
  if (!input.killsLoaded) reasons.push({ points: 0, text: t.domain.killsMissing });
  return { score, level: levelOf(score), reasons, campSuspected, recentKills: last30, fight };
}
