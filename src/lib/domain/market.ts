/** Prezzi: cargo incollato, ordini, tasse e storico. Come vendere sta in selling.ts. */
import { BASE_SALES_TAX } from '../config.ts';

export interface Order {
  price: number;
  volume: number;
  minVolume: number;
  station: number;
  systemId: number;
  /** "station", "solarsystem", "region" oppure numero di salti. */
  range: string;
}

export interface CargoLine {
  typeId: number;
  name: string;
  quantity: number;
}

export const salesTax = (accounting: number): number => BASE_SALES_TAX * (1 - 0.11 * accounting);

/** Interpreta le quantità copiate dal gioco: "1,234", "1.234", "1 234". */
function parseQuantity(text: string | undefined): number {
  const digits = (text ?? '').replace(/[\s.,'\u00a0\u202f]/g, '');
  return /^\d+$/.test(digits) ? Number(digits) : 1;
}

/** Perché una riga non si può vendere: copia di un progetto, nave con un nome proprio, fuori mercato, nome ignoto. */
export type SkipReason = 'blueprint' | 'ship' | 'offmarket' | 'unknown';

export interface ParsedCargo {
  lines: CargoLine[];
  /** Nomi lasciati fuori, senza ripetizioni. */
  skipped: Record<SkipReason, string[]>;
  /** Oggetti montati o usati: il mercato li accetta solo dopo averli riconfezionati. */
  assembled: string[];
  /** Righe lette, vuote escluse. */
  rows: number;
}

/** Dall'inventario ogni riga ha nome, quantità, gruppo e altre colonne. */
const GAME_COLUMNS = 3;

/**
 * Accetta il testo copiato dall'inventario (Ctrl+A, Ctrl+C) o righe "Nome x10".
 * Il gioco lascia vuota la quantità degli oggetti non impacchettati.
 */
export function parseCargo(text: string, idOf: (name: string) => number | undefined, isShipGroup: (group: string) => boolean = () => false): ParsedCargo {
  const found = new Map<number, CargoLine>();
  const skipped = { blueprint: new Set<string>(), ship: new Set<string>(), offmarket: new Set<string>(), unknown: new Set<string>() };
  const assembled = new Set<string>();
  let rows = 0;
  for (const raw of text.split(/\r?\n/)) {
    if (!raw.trim()) continue;
    rows++;
    const columns = raw.split('\t');
    const fromGame = columns.length >= GAME_COLUMNS;
    const loose = fromGame && !columns[1].trim();
    let name = columns[0].trim().replace(/\*$/, '');
    let quantity = parseQuantity(columns[1]);
    if (columns.length === 1 && idOf(name) === undefined) {
      const match = /^(.*?)\s+x?\s*([\d.,\u00a0\u202f]+)$/i.exec(name);
      if (match) [name, quantity] = [match[1].trim(), parseQuantity(match[2])];
    }
    const typeId = idOf(name);
    if (typeId === undefined) {
      skipped[!fromGame ? 'unknown' : isShipGroup(columns[2].trim()) ? 'ship' : 'offmarket'].add(name);
      continue;
    }
    if (loose && / Blueprint$/i.test(name)) {
      skipped.blueprint.add(name);
      continue;
    }
    if (loose) assembled.add(name);
    const line = found.get(typeId);
    if (line) line.quantity += quantity;
    else found.set(typeId, { typeId, name, quantity });
  }
  return {
    lines: [...found.values()], assembled: [...assembled], rows,
    skipped: { blueprint: [...skipped.blueprint], ship: [...skipped.ship], offmarket: [...skipped.offmarket], unknown: [...skipped.unknown] },
  };
}

/** Vero se l'ordine d'acquisto accetta merce nella stazione indicata. */
export function acceptsAt(order: Order, station: number, systemId: number, jumpsTo: (systemId: number) => number): boolean {
  if (order.station === station || order.range === 'region') return true;
  if (order.range === 'station') return false;
  if (order.systemId === systemId) return true;
  const range = Number(order.range);
  return Number.isFinite(range) && jumpsTo(order.systemId) <= range;
}

/** Un'offerta sotto la metà del prezzo medio è quasi sempre una trappola. */
export const isLowball = (price: number, reference: number): boolean => reference > 0 && price < reference * 0.5;

export interface DayPrice {
  /** Mezzanotte UTC, in millisecondi. */
  day: number;
  average: number;
  highest: number;
  lowest: number;
  volume: number;
}

export interface Level {
  price: number;
  volume: number;
}

/** Ordini raggruppati per prezzo, dal più conveniente per chi guarda. */
export function levels(orders: Order[], side: 'buy' | 'sell'): Level[] {
  const byPrice = new Map<number, number>();
  for (const o of orders) byPrice.set(o.price, (byPrice.get(o.price) ?? 0) + o.volume);
  const sign = side === 'sell' ? 1 : -1;
  return [...byPrice].map(([price, volume]) => ({ price, volume })).sort((a, b) => sign * (a.price - b.price));
}

const DAY = 86_400_000;

/** Giorni di scambio compresi negli ultimi `days` giorni dello storico. */
export const lastDays = (history: DayPrice[], days: number): DayPrice[] => {
  const end = history.at(-1)?.day ?? 0;
  return history.filter((d) => d.day > end - days * DAY);
};

/** Prezzo medio per pezzo scambiato negli ultimi `days` giorni. */
export function averageOver(history: DayPrice[], days: number): number | undefined {
  const recent = lastDays(history, days);
  const volume = recent.reduce((sum, d) => sum + d.volume, 0);
  return volume ? recent.reduce((sum, d) => sum + d.average * d.volume, 0) / volume : undefined;
}

/** Variazione tra l'ultima settimana e quella prima: 0.1 = +10%. */
export function weeklyChange(history: DayPrice[]): number | undefined {
  const end = history.at(-1)?.day ?? 0;
  const now = averageOver(history, 7);
  const before = averageOver(history.filter((d) => d.day <= end - 7 * DAY && d.day > end - 14 * DAY), 7);
  return now && before ? now / before - 1 : undefined;
}
