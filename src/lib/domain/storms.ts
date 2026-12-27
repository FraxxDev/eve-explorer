/** Tempeste metaliminali: quali sistemi toccano e con che forza. */
import type { StarGraph } from './graph.ts';

const KINDS = ['electric', 'gamma', 'plasma', 'exotic'] as const;
/** 'unknown': segnalata come tempesta, ma di un tipo che l'app non conosce. */
export type StormKind = (typeof KINDS)[number] | 'unknown';
export type StormStrength = 'core' | 'periphery';
/** Cosa fare delle tempeste elettriche quando si cerca un giro. */
export type StormMode = 'avoid' | 'ignore' | 'seek';

export interface Storm {
  kind: StormKind;
  systemId: number;
  /** Quando è stata segnalata in questo sistema, in millisecondi epoch. */
  since: number;
}

/** Una tempesta vista da uno dei sistemi che copre. */
export interface StormEffect {
  kind: StormKind;
  strength: StormStrength;
  /** Salti dal centro; 0 è il centro. */
  distance: number;
  /** Indice del sistema al centro. */
  center: number;
  since: number;
}

/** Fino a quanti salti dal centro arrivano gli effetti forti, e quelli deboli. */
const CORE_JUMPS = 1;
const REACH = 3;
const HOUR = 3_600_000;
/** Il centro si sposta di un salto tra 24 e 48 ore dopo l'ultimo spostamento. */
const STAYS_MIN = 24 * HOUR;
const STAYS_MAX = 48 * HOUR;

/** Legge le segnalazioni di EVE-Scout; quelle incomplete o che non sono tempeste si saltano. */
export function readStorms(rows: unknown, now: number): Storm[] {
  if (!Array.isArray(rows)) return [];
  const found = new Map<string, Storm>();
  for (const row of rows) {
    if (row?.observation_category !== 'storm' || !Number.isInteger(row.system_id)) continue;
    // I tipi hanno un suffisso, perché di ogni tempesta ce n'è più di una: electric_a, electric_b.
    const type = `${row.observation_type} ${row.display_name}`.toLowerCase();
    const kind = KINDS.find((k) => type.includes(k)) ?? 'unknown';
    const reported = Date.parse(row.created_at);
    const since = Math.min(now, Number.isFinite(reported) ? reported : now - (Number(row.hours_in_system) || 0) * HOUR);
    const key = `${kind}:${row.system_id}`;
    const known = found.get(key);
    if (!known || known.since < since) found.set(key, { kind, systemId: row.system_id, since });
  }
  return [...found.values()];
}

/**
 * Tempeste che toccano ogni sistema, dalla più vicina. Tipi diversi si sommano; di due tempeste
 * dello stesso tipo resta la più vicina.
 */
export function stormAreas(graph: StarGraph, storms: Storm[]): Map<number, StormEffect[]> {
  const areas = new Map<number, StormEffect[]>();
  for (const { kind, systemId, since } of storms) {
    const center = graph.get(systemId)?.index;
    if (center === undefined) continue;
    const seen = new Set([center]);
    let ring = [center];
    for (let distance = 0; distance <= REACH; distance++) {
      for (const i of ring) {
        const effect: StormEffect = { kind, strength: distance <= CORE_JUMPS ? 'core' : 'periphery', distance, center, since };
        const others = areas.get(i) ?? [];
        const same = others.find((e) => e.kind === kind);
        if (same && same.distance <= distance) continue;
        areas.set(i, [...others.filter((e) => e !== same), effect].sort((a, b) => a.distance - b.distance));
      }
      ring = ring.flatMap((i) => graph.neighbours[i]).filter((i) => !seen.has(i) && seen.add(i));
    }
  }
  return areas;
}

/** Sistemi in cui una tempesta elettrica impedisce di usare il cloak, e con che forza. */
export function electricAreas(areas: ReadonlyMap<number, StormEffect[]>): Map<number, StormStrength> {
  return new Map([...areas].flatMap(([i, effects]) => {
    const electric = effects.find((e) => e.kind === 'electric');
    return electric ? [[i, electric.strength] as const] : [];
  }));
}

/** Quanto fidarsi della posizione: segnalata da poco, forse già spostata, di sicuro in ritardo. */
export function stormAge(since: number, now: number): 'fresh' | 'moving' | 'late' {
  const age = now - since;
  if (age < STAYS_MIN) return 'fresh';
  return age <= STAYS_MAX ? 'moving' : 'late';
}
