/**
 * Scontri: molte kill di fila nello stesso sistema. Una battaglia finita pesa sul pericolo come poche kill sparse.
 *
 * Misurato su 183.673 kill PvP di 16 giorni in tutto New Eden (EVE Ref, 14-29/12/2026). In un sistema nullsec quieto
 * da un'ora, dopo uno scontro finito di almeno 20 kill un'altra kill arriva nei 30 minuti dopo nel 2-3,5% dei casi, quasi
 * uguale da 1 a 24 ore dalla fine e che le kill siano 100 o 600: come con 3-10 kill sparse (2,2-3%), non centinaia (5%).
 * Contando lo scontro come FIGHT_WEIGHT kill, a pari punteggio il pericolo misurato è quasi lo stesso con e senza
 * scontro, nel sistema (2,8% contro 2,5%, 3,5% contro 3,3%) e nei vicini (0,9% contro 0,6%, 1,5% contro 1,8%); prima i
 * vicini perdevano fino a 30 punti con il pericolo di chi ne perde 10. Accanto a uno scontro in corso invece si muore
 * come accanto a 6-19 kill all'ora: lì bastano i conti di sempre.
 */
import type { Kill } from './risk.ts';

const MINUTE = 60_000;
/** Pausa più lunga tra due kill dello stesso scontro. */
export const FIGHT_GAP = 20 * MINUTE;
/** Kill di fila perché sia uno scontro. */
export const FIGHT_KILLS = 20;
/** Quante kill sparse vale, in tutto, uno scontro finito. */
export const FIGHT_WEIGHT = 8;
/** Attaccanti per kill (mediana) da cui è una battaglia di flotta e non una strage di pochi. */
export const FLEET_ATTACKERS = 10;
/** Capsule: non contano tra le navi più perse. */
const POD = 670;
const TOP = 4;

export interface Count {
  id: number;
  count: number;
}

export interface Fight {
  systemId: number;
  start: number;
  end: number;
  /** Navi distrutte, capsule comprese. */
  kills: number;
  pods: number;
  value: number;
  /** Attaccanti per kill, mediana. */
  attackers: number;
  fleet: boolean;
  /** L'ultima kill è di meno di FIGHT_GAP fa: può continuare. */
  ongoing: boolean;
  /** Luogo (di solito un gate) dove è morta più della metà delle navi. */
  place?: number;
  /** Navi più perse, capsule escluse. */
  ships: Count[];
  /** Alleanze che hanno perso più navi. */
  losers: Count[];
  /** Alleanze presenti nel maggior numero di kill. */
  winners: Count[];
  /** Kill dello scontro. */
  ids: number[];
}

const top = (values: (number | undefined)[]): Count[] => {
  const count = new Map<number, number>();
  for (const v of values) if (v) count.set(v, (count.get(v) ?? 0) + 1);
  return [...count].map(([id, n]) => ({ id, count: n })).sort((a, b) => b.count - a.count || a.id - b.id).slice(0, TOP);
};

function describe(kills: Kill[], now: number): Fight {
  const sizes = kills.map((k) => k.attackers).sort((a, b) => a - b);
  const attackers = sizes[sizes.length >> 1];
  const [place] = top(kills.map((k) => k.locationId));
  const end = kills.at(-1)!.time;
  return {
    systemId: kills[0].systemId, start: kills[0].time, end, kills: kills.length,
    pods: kills.filter((k) => k.victimShip === POD).length, value: kills.reduce((sum, k) => sum + k.value, 0),
    attackers, fleet: attackers >= FLEET_ATTACKERS, ongoing: now - end <= FIGHT_GAP,
    place: place && place.count * 2 > kills.length ? place.id : undefined,
    ships: top(kills.map((k) => (k.victimShip === POD ? undefined : k.victimShip))),
    losers: top(kills.map((k) => k.victimAlliance)),
    winners: top(kills.flatMap((k) => k.alliances ?? [])),
    ids: kills.map((k) => k.id),
  };
}

/** Scontri tra le kill PvP di un sistema (non serve che siano in ordine), dal più recente. */
export function fightsIn(kills: readonly Kill[], now: number): Fight[] {
  const pvp = kills.filter((k) => !k.npc && k.time <= now).sort((a, b) => a.time - b.time);
  const fights: Fight[] = [];
  let run: Kill[] = [];
  const close = () => {
    if (run.length >= FIGHT_KILLS) fights.push(describe(run, now));
    run = [];
  };
  for (const kill of pvp) {
    if (run.length && kill.time - run.at(-1)!.time > FIGHT_GAP) close();
    run.push(kill);
  }
  close();
  return fights.reverse();
}

/** Peso di ogni kill di uno scontro finito: insieme valgono FIGHT_WEIGHT kill. Le altre kill pesano 1 e qui non ci sono. */
export function fightWeights(fights: readonly Fight[]): Map<number, number> {
  const weights = new Map<number, number>();
  for (const f of fights) {
    if (f.ongoing) continue;
    const weight = Math.min(1, FIGHT_WEIGHT / f.kills);
    for (const id of f.ids) weights.set(id, weight);
  }
  return weights;
}

export interface FightNear {
  /** Sistema dello scontro, per indice. */
  system: number;
  fight: Fight;
  /** Salti dalla rotta: 0 se è sulla rotta. */
  distance: number;
}

/** Scontri in corso sulla rotta o a pochi salti, dal più vicino. `fights` è per indice di sistema. */
export function fightsNear(path: readonly number[], fights: ReadonlyMap<number, Fight>, neighbours: readonly (readonly number[])[], within = 2): FightNear[] {
  if (!fights.size || !path.length) return [];
  const distance = new Map<number, number>(path.map((i) => [i, 0]));
  let ring = [...new Set(path)];
  for (let step = 1; step <= within; step++) {
    ring = ring.flatMap((i) => neighbours[i]).filter((i) => !distance.has(i) && distance.set(i, step));
  }
  return [...fights].flatMap(([system, fight]) => (distance.has(system) ? [{ system, fight, distance: distance.get(system)! }] : []))
    .sort((a, b) => a.distance - b.distance || b.fight.kills - a.fight.kills);
}

/** Pagina di zKillboard con tutte le kill di quell'ora nel sistema, per chi vuole il resoconto intero. */
export function relatedUrl(fight: Fight): string {
  const at = new Date(fight.start);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `https://zkillboard.com/related/${fight.systemId}/${at.getUTCFullYear()}${pad(at.getUTCMonth() + 1)}${pad(at.getUTCDate())}${pad(at.getUTCHours())}00/`;
}
