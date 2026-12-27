/** Quanto vale ciò che si estrae: grezzo, compresso o raffinato. Logica pura. */
import type { Ore } from '../data/types.ts';

/** Tassa di raffinazione delle stazioni NPC senza standing, e standing a cui sparisce. */
const REFINE_TAX = 0.05;
const FREE_STANDING = 6.67;

/** Parte dei minerali che si ottiene in una stazione NPC. `base` è la resa della stazione: 0.5 = 50%. */
export const refineYield = (base: number, reprocessing: number, efficiency: number, processing: number): number =>
  base * (1 + 0.03 * reprocessing) * (1 + 0.02 * efficiency) * (1 + 0.02 * processing);

export const refineTax = (standing: number): number =>
  REFINE_TAX * Math.max(0, Math.min(1, 1 - standing / FREE_STANDING));

export const FORMS = ['raw', 'compressed', 'minerals'] as const;
export type OreForm = (typeof FORMS)[number];

export interface OreValue extends Partial<Record<OreForm, number>> {
  best?: OreForm;
  /** Il valore più alto dei tre. */
  top?: number;
}

/**
 * ISK per ogni m³ estratto, nelle tre forme. Un pezzo compresso vale un pezzo grezzo: cambia solo lo spazio che occupa.
 * `kept` è ciò che resta della vendita dopo le tasse, `refined` ciò che resta dei minerali dopo resa e tassa.
 */
export function oreValue(ore: Ore, volume: number, priceOf: (type: number) => number | undefined, kept: number, refined: number): OreValue {
  if (!volume) return {};
  const perM3 = (unit: number | undefined) => (unit ? (unit * kept) / volume : undefined);
  const complete = ore.yields.length > 0 && ore.yields.every(([type]) => priceOf(type));
  const batch = ore.yields.reduce((sum, [type, quantity]) => sum + quantity * (priceOf(type) ?? 0), 0);
  const value: OreValue = {
    raw: perM3(priceOf(ore.id)), compressed: perM3(priceOf(ore.compressed)),
    minerals: complete ? perM3((batch / ore.batch) * refined) : undefined,
  };
  for (const form of FORMS) if ((value[form] ?? 0) > (value.top ?? 0)) [value.best, value.top] = [form, value[form]];
  return value;
}

export type OreColumn = 'name' | 'top' | OreForm;

/** Ordina per colonna; chi non ha dati va sempre in fondo. */
export function sortOres<T extends { name: string; value: OreValue }>(rows: T[], column: OreColumn, ascending: boolean): T[] {
  const way = ascending ? 1 : -1;
  if (column === 'name') return [...rows].sort((a, b) => way * a.name.localeCompare(b.name, 'en'));
  return [...rows].sort((a, b) => {
    const [x, y] = [a.value[column], b.value[column]];
    if (x === undefined || y === undefined) return Number(x === undefined) - Number(y === undefined) || a.name.localeCompare(b.name, 'en');
    return way * (x - y) || a.name.localeCompare(b.name, 'en');
  });
}

export interface Mined {
  date: string;
  solar_system_id: number;
  type_id: number;
  quantity: number;
}

export interface MinedTotal {
  units: number;
  volume: number;
  /** ISK stimati, senza ciò che non ha prezzo. */
  value: number;
  /** m³ rimasti fuori dal valore perché senza prezzo. */
  unpriced: number;
}

export type LogGroup = 'day' | 'ore' | 'system';

/** Somma il registro per giorno, minerale o sistema. `perM3` dà gli ISK per m³. */
export function sumMined(entries: Mined[], volumeOf: (type: number) => number, perM3: (type: number) => number | undefined, by?: LogGroup): Map<string, MinedTotal> {
  const groups = new Map<string, MinedTotal>();
  for (const e of entries) {
    const key = by === 'day' ? e.date : by === 'ore' ? String(e.type_id) : by === 'system' ? String(e.solar_system_id) : '';
    const total = groups.get(key) ?? { units: 0, volume: 0, value: 0, unpriced: 0 };
    const volume = e.quantity * volumeOf(e.type_id);
    const worth = perM3(e.type_id);
    total.units += e.quantity;
    total.volume += volume;
    if (worth === undefined) total.unpriced += volume;
    else total.value += volume * worth;
    groups.set(key, total);
  }
  return groups;
}
