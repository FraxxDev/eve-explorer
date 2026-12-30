/**
 * Valore di riferimento per gli scambi tra giocatori: buy, sell e split (la loro media), come Janice.
 * Al mercato si incassa a buy o a sell; lo split serve quando si tratta con un altro giocatore. Logica pura.
 */
import type { Level } from './market.ts';

/**
 * Oltre questo divario lo split non dice molto: l'oggetto si scambia poco o il prezzo è gonfiato.
 * Scelto a mano, come regola pratica.
 */
export const WIDE_GAP = 0.25;

export interface SplitPrice {
  buy: number;
  sell: number;
  /** Media tra buy e sell. */
  split: number;
  /** Quanto si perde vendendo subito rispetto al sell: 0.2 = 20%. */
  gap: number;
  /** Divario oltre `WIDE_GAP`: lo split è poco affidabile. */
  wide: boolean;
}

/** Senza uno dei due prezzi lo split non esiste. Un buy sopra il sell (ordini a raggio) dà divario zero. */
export function splitOf(buy: number | undefined, sell: number | undefined): SplitPrice | undefined {
  if (!buy || !sell || buy < 0 || sell < 0) return undefined;
  const gap = Math.max(0, (sell - buy) / sell);
  return { buy, sell, split: (buy + sell) / 2, gap, wide: gap > WIDE_GAP };
}

/** Prezzo medio per pezzo consumando i livelli uno dopo l'altro, dal migliore. */
export function fillAverage(levels: Level[], quantity: number): { average: number; filled: number } | undefined {
  let left = Math.max(0, quantity);
  let paid = 0;
  for (const level of levels) {
    if (left <= 0) break;
    const taken = Math.min(left, level.volume);
    paid += taken * level.price;
    left -= taken;
  }
  const filled = Math.max(0, quantity) - left;
  return filled > 0 ? { average: paid / filled, filled } : undefined;
}

export interface QuantitySplit extends SplitPrice {
  /** Gli ordini di un lato non bastano per tutti i pezzi: le medie valgono per meno pezzi. */
  short: boolean;
  /** Pezzi coperti da chi compra e da chi vende. */
  buyFilled: number;
  sellFilled: number;
}

/** Split per una quantità: buy e sell sono le medie che si pagherebbero davvero consumando gli ordini. */
export function splitFor(book: { buy: Level[]; sell: Level[] }, quantity: number): QuantitySplit | undefined {
  const buy = fillAverage(book.buy, quantity);
  const sell = fillAverage(book.sell, quantity);
  const base = splitOf(buy?.average, sell?.average);
  if (!base || !buy || !sell) return undefined;
  return { ...base, short: buy.filled < quantity || sell.filled < quantity, buyFilled: buy.filled, sellFilled: sell.filled };
}

export interface ValuedLine {
  typeId: number;
  quantity: number;
  /** Prezzi per pezzo. */
  price: SplitPrice;
}

export interface CargoValue {
  lines: ValuedLine[];
  /** Totali per tutto il carico con un prezzo. */
  buy: number;
  sell: number;
  split: number;
  gap: number;
  /** Oggetti con un divario troppo grande. */
  unreliable: number;
  /** Oggetti senza buy o senza sell nell'hub: restano fuori dai totali. */
  missing: number[];
}

/** Valore di un carico in un hub, da prezzi per pezzo già riassunti (per esempio da Fuzzwork). */
export function cargoValue(cargo: { typeId: number; quantity: number }[], prices: Record<number, { buy: number; sell: number } | undefined>): CargoValue {
  const lines: ValuedLine[] = [];
  const missing: number[] = [];
  for (const { typeId, quantity } of cargo) {
    const price = splitOf(prices[typeId]?.buy, prices[typeId]?.sell);
    if (price && quantity > 0) lines.push({ typeId, quantity, price });
    else missing.push(typeId);
  }
  const buy = lines.reduce((sum, l) => sum + l.price.buy * l.quantity, 0);
  const sell = lines.reduce((sum, l) => sum + l.price.sell * l.quantity, 0);
  return {
    lines, buy, sell, split: (buy + sell) / 2, gap: sell > 0 ? Math.max(0, (sell - buy) / sell) : 0,
    unreliable: lines.filter((l) => l.price.wide).length, missing,
  };
}

/** Offerta "al tot per cento del buy", come nei buyback di corporazione. */
export const buyback = (value: CargoValue, percent: number): number => (value.buy * Math.max(0, percent)) / 100;
