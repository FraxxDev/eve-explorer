/** Portafoglio: movimenti per categoria, archivio locale e stato dei propri ordini. */
import type { Order } from './market.ts';

export interface Entry {
  id: number;
  /** Millisecondi. */
  date: number;
  /** Positivo se entra, negativo se esce. */
  amount: number;
  /** Tipo di movimento dato da CCP. */
  type: string;
}

export const CATEGORIES = ['market', 'bounties', 'missions', 'contracts', 'planets', 'industry', 'escrow', 'fees', 'insurance', 'transfers', 'travel', 'skills', 'other'] as const;
export type Category = (typeof CATEGORIES)[number];

/** Dal più specifico: vince la prima regola che corrisponde. */
const RULES: [RegExp, Category][] = [
  [/^market_escrow$/, 'escrow'],
  [/^(transaction_tax|brokers_fee|market_provider_tax|market_fine_paid|market_security_tax|advertisement_listing_fee)$/, 'fees'],
  [/^market_transaction$/, 'market'],
  [/^(bounty|npc_bounty|ess_escrow)/, 'bounties'],
  [/^(agent_|mission_|acceleration_gate_fee|daily_|milestone_|opportunity_|season_|campaign_|air_career|achievement_|project_|freelance_|insurgency_|resource_wars|lp_store)/, 'missions'],
  [/^contract_/, 'contracts'],
  [/^planetary_/, 'planets'],
  [/^(manufacturing|reaction|copying|researching_|reverse_engineering|industry_|factory_|reprocessing_tax|datacore_fee)/, 'industry'],
  [/^insurance$/, 'insurance'],
  [/^(player_|corporation_|corporate_reward|inheritance|external_trade)/, 'transfers'],
  [/^(jump_clone_|clone_|structure_gate_jump|docking_fee|allignment_based_gate_toll|repair_bill|asset_safety)/, 'travel'],
  [/^skill_purchase$/, 'skills'],
];
export const categoryOf = (type: string): Category => RULES.find(([rule]) => rule.test(type))?.[1] ?? 'other';

/** Unisce i movimenti salvati a quelli nuovi, senza doppioni, dal più recente. CCP ne tiene solo 30 giorni. */
export function mergeLedger(saved: Entry[], fresh: Entry[]): Entry[] {
  const all = new Map(saved.map((e) => [e.id, e]));
  for (const e of fresh) all.set(e.id, e);
  return [...all.values()].sort((a, b) => b.date - a.date || b.id - a.id);
}

export interface Flow {
  income: number;
  expenses: number;
}
export interface Summary extends Flow {
  /** Dalla categoria che pesa di più. */
  rows: (Flow & { category: Category })[];
}

/** Entrate e uscite da `since` in poi. */
export function summarize(entries: Entry[], since: number): Summary {
  const byCategory = new Map<Category, Flow>();
  const total: Flow = { income: 0, expenses: 0 };
  for (const e of entries) {
    if (e.date < since) continue;
    const category = categoryOf(e.type);
    let row = byCategory.get(category);
    if (!row) byCategory.set(category, (row = { income: 0, expenses: 0 }));
    const side = e.amount >= 0 ? 'income' : 'expenses';
    row[side] += Math.abs(e.amount);
    total[side] += Math.abs(e.amount);
  }
  return { ...total, rows: [...byCategory].map(([category, flow]) => ({ category, ...flow })).sort((a, b) => Math.max(b.income, b.expenses) - Math.max(a.income, a.expenses)) };
}

export interface MyOrder {
  id: number;
  type: number;
  buy: boolean;
  price: number;
  left: number;
  total: number;
  station: number;
  region: number;
  ends: number;
  /** ISK bloccati in un ordine d'acquisto. */
  escrow: number;
}

/** Miglior prezzo altrui che passa davanti all'ordine nella stessa stazione; undefined se è il primo. `own` sono i propri ordini, che non si fanno concorrenza. */
export function beatenBy(mine: MyOrder, book: Order[], own: MyOrder[] = []): number | undefined {
  const family = new Set(own.filter((o) => o.type === mine.type && o.buy === mine.buy && o.station === mine.station).map((o) => o.price));
  const others = book.filter((o) => o.station === mine.station && !family.has(o.price) && (mine.buy ? o.price > mine.price : o.price < mine.price)).map((o) => o.price);
  if (!others.length) return undefined;
  return mine.buy ? Math.max(...others) : Math.min(...others);
}
