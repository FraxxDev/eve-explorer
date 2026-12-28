/** Come vendere un oggetto: subito a chi compra, con un proprio ordine, o un po' e un po'. Logica pura. */
import type { RoadRules } from './roads.ts';
import { isLowball, type DayPrice, type Order } from './market.ts';

const DAY = 86_400_000;
/** Giorni di storico usati per stimare prezzo e richiesta. */
const RECENT_DAYS = 14;
/** Parte degli scambi della regione che un solo venditore può sperare di prendersi. */
export const MARKET_SHARE = 0.2;
/** Commissione minima del broker per ogni ordine, in ISK. */
const MIN_BROKER_FEE = 100;
const BASE_BROKER_FEE = 0.03;

/** Commissione del broker nelle stazioni NPC, senza contare le standing. */
export const brokerFee = (brokerRelations: number): number => BASE_BROKER_FEE - 0.003 * brokerRelations;

export interface Fees {
  tax: number;
  broker: number;
}

/** Quanto ci si può aspettare da un proprio ordine di vendita. */
export interface Listing {
  price: number;
  /** Pezzi al giorno che si riescono a vendere. */
  daily: number;
}

/** Un mercato visto da un solo oggetto. */
export interface Offer {
  market: string;
  /** Chi compra a un prezzo onesto, consegnando lì. */
  buyers: Order[];
  listing?: Listing;
}

export interface SaleStep {
  market: string;
  how: 'now' | 'order';
  price: number;
  amount: number;
  /** ISK che restano, tolte tassa e commissione. */
  net: number;
  /** Attesa stimata, solo per gli ordini. */
  days: number;
}

export interface SalePlan {
  steps: SaleStep[];
  net: number;
  sold: number;
}

const median = (values: number[]): number => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

/**
 * Prezzo e velocità realistici per un proprio ordine: non oltre l'offerta più bassa già presente,
 * né oltre quanto si è davvero pagato di recente nei giorni buoni.
 */
export function listingFrom(history: DayPrice[], cheapest: number | undefined, now: number): Listing | undefined {
  const recent = history.filter((d) => d.day > now - (RECENT_DAYS + 1) * DAY && d.volume > 0);
  if (!recent.length) return undefined;
  const paid = median(recent.map((d) => d.highest));
  const daily = (recent.reduce((sum, d) => sum + d.volume, 0) / RECENT_DAYS) * MARKET_SHARE;
  return { price: Math.min(paid, cheapest ?? Infinity), daily };
}

export const fairBuyers = (orders: Order[], reference: number): Order[] =>
  orders.filter((o) => !isLowball(o.price, reference)).sort((a, b) => b.price - a.price);

function plan(quantity: number, offers: Offer[], fees: Fees, days: number): SalePlan {
  const choices = offers.flatMap((offer) => [
    ...offer.buyers.map((order) => ({ offer, order, price: order.price, value: order.price * (1 - fees.tax), room: order.volume })),
    ...(offer.listing && days > 0
      ? [{ offer, order: undefined, price: offer.listing.price, value: offer.listing.price * (1 - fees.tax - fees.broker), room: Math.floor(offer.listing.daily * days) }]
      : []),
  ]).sort((a, b) => b.value - a.value);

  const steps = new Map<string, SaleStep>();
  /** Un ordine d'acquisto può valere in più stazioni, ma si riempie una volta sola. */
  const used = new Set<Order>();
  let left = quantity;
  for (const { offer, order, price, room } of choices) {
    if (left <= 0) break;
    if (order && (used.has(order) || left < Math.min(order.minVolume, order.volume))) continue;
    const amount = Math.min(left, room);
    if (amount <= 0) continue;
    if (order) used.add(order);
    left -= amount;
    const how = order ? 'now' : 'order';
    const key = `${offer.market}:${how}:${price}`;
    const step = steps.get(key) ?? { market: offer.market, how, price, amount: 0, net: 0, days: 0 };
    step.amount += amount;
    steps.set(key, step);
  }
  for (const step of steps.values()) {
    const gross = step.amount * step.price;
    const daily = offers.find((o) => o.market === step.market)?.listing?.daily ?? 0;
    step.net = gross * (1 - fees.tax) - (step.how === 'order' ? Math.max(MIN_BROKER_FEE, gross * fees.broker) : 0);
    step.days = step.how === 'order' ? step.amount / daily : 0;
  }
  const list = [...steps.values()];
  return { steps: list, net: list.reduce((sum, s) => sum + s.net, 0), sold: quantity - left };
}

/** Il piano più redditizio tra vendere subito e aspettare fino a `days` giorni. */
export function planSale(quantity: number, offers: Offer[], fees: Fees, days: number): SalePlan {
  const now = plan(quantity, offers, fees, 0);
  if (days <= 0) return now;
  const patient = plan(quantity, offers, fees, days);
  return patient.net > now.net ? patient : now;
}

/** Tutti i gruppi di 1..max elementi. */
export function groupsOf<T>(items: T[], max: number): T[][] {
  let last: { group: T[]; from: number }[] = [{ group: [], from: 0 }];
  const all: T[][] = [];
  for (let size = 1; size <= max; size++) {
    last = last.flatMap(({ group, from }) => items.slice(from).map((item, i) => ({ group: [...group, item], from: from + i + 1 })));
    all.push(...last.map((l) => l.group));
  }
  return all;
}

/** Tutti gli ordini in cui si possono visitare pochi posti. */
export const orderings = <T>(items: T[]): T[][] =>
  items.length < 2 ? [items] : items.flatMap((item, i) => orderings(items.filter((_, j) => j !== i)).map((rest) => [item, ...rest]));

/** Ciò da cui dipende un confronto tra mercati. */
export interface SaleQuery {
  cargo: { typeId: number; quantity: number }[];
  origin: number;
  lowsec: boolean;
  /** Regole della strada con carico. */
  roads: Pick<RoadRules, 'style' | 'minScore'>;
}

export type SaleChange = 'cargo' | 'origin' | 'lowsec' | 'roads';

/** Cosa è cambiato da quando il confronto è stato fatto. L'ordine degli oggetti non conta. */
export function changesSince(done: SaleQuery, now: SaleQuery): SaleChange[] {
  const before = new Map(done.cargo.map((c) => [c.typeId, c.quantity]));
  const sameCargo = before.size === now.cargo.length && now.cargo.every((c) => before.get(c.typeId) === c.quantity);
  const sameRoads = done.roads.style === now.roads.style && (now.roads.style !== 'safe' || done.roads.minScore === now.roads.minScore);
  return [...(sameCargo ? [] : ['cargo' as const]), ...(done.origin === now.origin ? [] : ['origin' as const]), ...(done.lowsec === now.lowsec ? [] : ['lowsec' as const]), ...(sameRoads ? [] : ['roads' as const])];
}
