/** Lavori industriali: materiali, durata, costo e guadagno. Logica pura. */
import type { Amount, Blueprint } from '../data/types.ts';

/** Sovrattassa SCC, uguale ovunque. */
const SCC = 0.04;
const ALPHA_TAX = 0.0025;
/** Tassa delle stazioni NPC. */
export const NPC_TAX = 0.0025;
/** Materiali risparmiati negli Engineering Complex. */
export const COMPLEX_SAVING = 0.01;
export const MAX_ME = 10;
export const MAX_TE = 20;

export const isReaction = (blueprint: Blueprint): boolean => blueprint.activity === 11;

/** Materiali di un lavoro: si arrotonda sul totale, con almeno un pezzo per lancio. Le reazioni non hanno ME. */
export function jobMaterials(blueprint: Blueprint, runs: number, me: number, saving = 0): Amount[] {
  const factor = isReaction(blueprint) ? 1 : (1 - me / 100) * (1 - saving);
  return blueprint.materials.map(([type, base]) => [type, Math.max(runs, Math.ceil(Number((runs * base * factor).toFixed(2))))]);
}

/** Secondi di un lavoro. Per le reazioni resta il tempo senza bonus. */
export function jobSeconds(blueprint: Blueprint, runs: number, te: number, industry: number, advanced: number): number {
  const base = blueprint.time * runs;
  return isReaction(blueprint) ? base : base * (1 - te / 100) * (1 - 0.04 * industry) * (1 - 0.03 * advanced);
}

/** Valore stimato da CCP (EIV), su cui si calcola il costo. Assente se manca il prezzo di un materiale. */
export function estimatedValue(blueprint: Blueprint, runs: number, adjusted: Record<number, number>): number | undefined {
  if (blueprint.materials.some(([type]) => !adjusted[type])) return undefined;
  return runs * blueprint.materials.reduce((sum, [type, base]) => sum + base * adjusted[type], 0);
}

export interface JobFees {
  /** Indice di costo del sistema. */
  index: number;
  /** Sconto della struttura sull'indice: 0.03 = 3%. */
  discount: number;
  /** Tassa di chi possiede la struttura. */
  tax: number;
  alpha: boolean;
}

export const jobCost = (value: number, { index, discount, tax, alpha }: JobFees): number =>
  value * (index * (1 - discount) + tax + SCC + (alpha ? ALPHA_TAX : 0));

export interface Priced {
  type: number;
  quantity: number;
  /** Assente se nessuno lo vende o lo compra. */
  price?: number;
  total?: number;
}

/** Un prezzo a zero vuol dire nessun ordine. */
export const priced = (amounts: Amount[], priceOf: (type: number) => number | undefined): Priced[] =>
  amounts.map(([type, quantity]) => {
    const price = priceOf(type) || undefined;
    return { type, quantity, price, total: price && price * quantity };
  });

/** Somma, o niente se manca anche un solo prezzo: un totale parziale sembrerebbe un affare. */
export const totalOf = (lines: Priced[]): number | undefined =>
  lines.some((l) => l.total === undefined) ? undefined : lines.reduce((sum, l) => sum + l.total!, 0);

export interface Outcome {
  /** ISK incassati, tolte tassa e commissione. */
  income?: number;
  profit?: number;
  perUnit?: number;
  perHour?: number;
}

/** Guadagno di un lavoro. `kept` è la parte dell'incasso che resta dopo le tasse. */
export function outcome(price: number | undefined, units: number, kept: number, costs: number | undefined, seconds: number): Outcome {
  if (!price) return {};
  const income = price * units * kept;
  if (costs === undefined) return { income };
  const profit = income - costs;
  return { income, profit, perUnit: profit / units, perHour: (profit / seconds) * 3600 };
}

export interface JobTimes {
  status: string;
  start_date: string;
  end_date: string;
}

/** Finito, da ritirare. CCP può segnarlo ancora come attivo. */
export const isFinished = (job: JobTimes, now: number): boolean =>
  job.status === 'ready' || (job.status === 'active' && Date.parse(job.end_date) <= now);

/** Parte completata, da 0 a 1. */
export function jobProgress(job: JobTimes, now: number): number {
  if (isFinished(job, now)) return 1;
  const start = Date.parse(job.start_date);
  return Math.max(0, Math.min(1, (now - start) / (Date.parse(job.end_date) - start)));
}

/** Prima quelli finiti, poi chi finisce prima; in fondo quelli in pausa. */
export function sortJobs<T extends JobTimes>(jobs: T[], now: number): T[] {
  const rank = (job: T) => (isFinished(job, now) ? 0 : job.status === 'active' ? 1 : 2);
  return jobs.filter((j) => ['active', 'paused', 'ready'].includes(j.status))
    .sort((a, b) => rank(a) - rank(b) || Date.parse(a.end_date) - Date.parse(b.end_date));
}

interface Owned {
  type_id: number;
  quantity: number;
  runs: number;
  material_efficiency: number;
  time_efficiency: number;
}

export interface BlueprintStack {
  key: string;
  type: number;
  copy: boolean;
  me: number;
  te: number;
  /** Lanci rimasti di ogni copia. */
  runs?: number;
  count: number;
}

/** Progetti uguali in una riga sola. */
export function stackBlueprints(owned: Owned[]): BlueprintStack[] {
  const stacks = new Map<string, BlueprintStack>();
  for (const b of owned) {
    const copy = b.quantity === -2;
    const key = [b.type_id, copy, b.material_efficiency, b.time_efficiency, b.runs].join('/');
    const stack = stacks.get(key) ?? { key, type: b.type_id, copy, me: b.material_efficiency, te: b.time_efficiency, runs: copy ? b.runs : undefined, count: 0 };
    stack.count += Math.max(1, b.quantity);
    stacks.set(key, stack);
  }
  return [...stacks.values()];
}
