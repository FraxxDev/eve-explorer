/**
 * Industria planetaria: resa degli estrattori, limiti di una colonia, flussi e guadagno. Logica pura.
 * CPU, Power Grid, costi e risorse vengono dai dati ufficiali di CCP (build 3857798, dicembre 2026); la resa degli
 * estrattori dalla sua guida: developers.eveonline.com/docs/guides/pi
 */
import type { Amount, Schematic } from '../data/types.ts';

const HOUR = 3600;

export type PlanetKind = 'temperate' | 'ice' | 'gas' | 'oceanic' | 'lava' | 'barren' | 'storm' | 'plasma';

/** Tipo di pianeta: id dell'oggetto nel gioco e risorse che si possono estrarre. */
export const PLANETS: Record<PlanetKind, { type: number; resources: number[] }> = {
  temperate: { type: 11, resources: [2073, 2268, 2287, 2288, 2305] },
  ice: { type: 12, resources: [2073, 2268, 2272, 2286, 2310] },
  gas: { type: 13, resources: [2267, 2268, 2309, 2310, 2311] },
  oceanic: { type: 2014, resources: [2073, 2268, 2286, 2287, 2288] },
  lava: { type: 2015, resources: [2267, 2272, 2306, 2307, 2308] },
  barren: { type: 2016, resources: [2073, 2267, 2268, 2270, 2288] },
  storm: { type: 2017, resources: [2267, 2268, 2308, 2309, 2310] },
  plasma: { type: 2063, resources: [2267, 2270, 2272, 2306, 2308] },
};
export const KINDS = Object.keys(PLANETS) as PlanetKind[];
/** Gli unici pianeti dove si possono costruire gli impianti per i prodotti di livello 4. */
const HIGH_TECH: PlanetKind[] = ['barren', 'temperate'];

/** CPU, Power Grid e costo della Command Center a ogni livello; il costo è quello per salire dal precedente. */
export const COMMAND = [
  { cpu: 1675, power: 6000, cost: 0 }, { cpu: 7057, power: 9000, cost: 580_000 }, { cpu: 12136, power: 12000, cost: 930_000 },
  { cpu: 17215, power: 15000, cost: 1_200_000 }, { cpu: 21315, power: 17000, cost: 1_500_000 }, { cpu: 25415, power: 19000, cost: 2_100_000 },
];

const BUILDINGS = {
  extractor: { cpu: 400, power: 2600, cost: 45_000 },
  head: { cpu: 110, power: 550, cost: 0 },
  basic: { cpu: 200, power: 800, cost: 75_000 },
  advanced: { cpu: 500, power: 700, cost: 250_000 },
  highTech: { cpu: 1100, power: 400, cost: 525_000 },
  storage: { cpu: 500, power: 700, cost: 250_000 },
  launchpad: { cpu: 3600, power: 700, cost: 900_000 },
};
/** Collegamento di livello 0: parte fissa e parte per ogni km. */
const LINK = { cpu: 15, power: 10, cpuPerKm: 0.2, powerPerKm: 0.15 };
export const MAX_HEADS = 10;

/** Metri cubi che entrano in ogni magazzino. */
const COMMAND_ROOM = 500;
const STORAGE_ROOM = 12_000;
const LAUNCHPAD_ROOM = 10_000;
const STORAGES = new Set([2257, 2535, 2536, 2541, 2558, 2560, 2561, 2562]);
const LAUNCHPADS = new Set([2256, 2542, 2543, 2544, 2552, 2555, 2556, 2557]);
const COMMANDS = new Set([2254, 2524, 2525, 2533, 2534, 2549, 2550, 2551]);

/** Valore per pezzo su cui si calcola la tassa doganale, per livello del prodotto. */
const TAX_BASE = [5, 400, 7200, 60_000, 1_200_000];
/** Importare costa la metà che esportare. */
const IMPORT_SHARE = 0.5;

// Ricette

export type Recipes = Map<number, Schematic>;
export const recipesOf = (schematics: Schematic[]): Recipes => new Map(schematics.map((s) => [s.output[0], s]));

/** Livello di un prodotto: 0 per le risorse grezze, fino a 4. */
export function tierOf(type: number, recipes: Recipes): number {
  const recipe = recipes.get(type);
  return recipe ? 1 + Math.max(...recipe.inputs.map(([input]) => tierOf(input, recipes))) : 0;
}

/** Risorse grezze da cui nasce un prodotto. */
export function resourcesFor(type: number, recipes: Recipes): number[] {
  const recipe = recipes.get(type);
  return recipe ? [...new Set(recipe.inputs.flatMap(([input]) => resourcesFor(input, recipes)))] : [type];
}

/** Risorse grezze che servono per un pezzo. */
export function rawPerUnit(type: number, recipes: Recipes): number {
  const recipe = recipes.get(type);
  return recipe ? recipe.inputs.reduce((sum, [input, amount]) => sum + amount * rawPerUnit(input, recipes), 0) / recipe.output[1] : 1;
}

/** Pianeti che da soli hanno tutto il necessario per quel prodotto. */
export function planetsFor(type: number, recipes: Recipes): PlanetKind[] {
  const needed = resourcesFor(type, recipes);
  const highTech = tierOf(type, recipes) === 4;
  return KINDS.filter((kind) => needed.every((r) => PLANETS[kind].resources.includes(r)) && (!highTech || HIGH_TECH.includes(kind)));
}

/** Pianeti dove si può costruire la fabbrica, comprando gli ingredienti. */
export const factoryPlanets = (type: number, recipes: Recipes): PlanetKind[] => (tierOf(type, recipes) === 4 ? HIGH_TECH : KINDS);

// Estrattori

const DECAY = 0.012;
const NOISE = 0.8;
/** I calcoli di CCP contano il tempo in quarti d'ora. */
const BAR = 900;

/** Pezzi estratti a ogni ciclo. `base` è il `qty_per_cycle` delle API: vale per un quarto d'ora, non per l'intero ciclo. */
export function extraction(base: number, cycle: number, cycles: number): number[] {
  const width = cycle / BAR;
  const phase = base ** 0.7;
  return Array.from({ length: cycles }, (_, i) => {
    const time = (i + 0.5) * width;
    const wave = Math.max(0, (Math.cos(phase + time / 12) + Math.cos(phase / 2 + time * 0.2) + Math.cos(time * 0.5)) / 3);
    return Math.floor(width * (base / (1 + time * DECAY)) * (1 + NOISE * wave));
  });
}

const sum = (values: number[]): number => values.reduce((total, v) => total + v, 0);

export interface Program {
  base: number;
  /** Durata di un ciclo e di tutto il programma, in secondi. */
  cycle: number;
  length: number;
}

export const cyclesOf = ({ base, cycle, length }: Program): number[] => extraction(base, cycle, Math.max(0, Math.round(length / cycle)));
/** Media all'ora su tutto il programma. */
export const averageRate = (program: Program): number => (program.length > 0 ? (sum(cyclesOf(program)) / program.length) * HOUR : 0);

/** Più lungo è il programma, più rari sono i cicli: un quarto d'ora fino a 25 ore, poi raddoppia ogni volta che raddoppia la durata. */
export const cycleFor = (hours: number): number => BAR * 2 ** Math.max(0, Math.floor(Math.log2(hours / 25)) + 1);
export const programOf = (base: number, hours: number): Program => ({ base, cycle: cycleFor(hours), length: hours * HOUR });

// Colonia

export interface Plan {
  /** Livello della Command Center, da 0 a 5. */
  level: number;
  extractors: { resource: number; perHour: number; heads: number }[];
  factories: { product: number; count: number }[];
  storages: number;
  launchpads: number;
  /** Lunghezza media di un collegamento. */
  linkKm: number;
}

export interface Usage {
  cpu: number;
  power: number;
  maxCpu: number;
  maxPower: number;
  /** ISK per costruire tutto, senza la Command Center da comprare al mercato. */
  cost: number;
  fits: boolean;
}

const buildingFor = (tier: number) => (tier <= 1 ? BUILDINGS.basic : tier < 4 ? BUILDINGS.advanced : BUILDINGS.highTech);

/** Quanto consuma una colonia. Conta il minimo dei collegamenti: uno in meno delle strutture, tutti di livello 0. */
export function usageOf(plan: Plan, recipes: Recipes): Usage {
  const parts: [{ cpu: number; power: number; cost: number }, number][] = [
    [BUILDINGS.extractor, plan.extractors.length], [BUILDINGS.head, sum(plan.extractors.map((e) => e.heads))],
    ...plan.factories.map((f): [typeof BUILDINGS.basic, number] => [buildingFor(tierOf(f.product, recipes)), f.count]),
    [BUILDINGS.storage, plan.storages], [BUILDINGS.launchpad, plan.launchpads],
  ];
  const structures = plan.extractors.length + sum(plan.factories.map((f) => f.count)) + plan.storages + plan.launchpads;
  const links = Math.max(0, structures - 1);
  const total = (key: 'cpu' | 'power' | 'cost') => sum(parts.map(([building, count]) => building[key] * count));
  const cpu = total('cpu') + links * (LINK.cpu + LINK.cpuPerKm * plan.linkKm);
  const power = total('power') + links * (LINK.power + LINK.powerPerKm * plan.linkKm);
  const { cpu: maxCpu, power: maxPower } = COMMAND[plan.level];
  const cost = total('cost') + sum(COMMAND.slice(0, plan.level + 1).map((c) => c.cost));
  return { cpu, power, maxCpu, maxPower, cost, fits: cpu <= maxCpu && power <= maxPower };
}

export interface FactoryFlow {
  product: number;
  count: number;
  /** Pezzi prodotti all'ora. */
  perHour: number;
  /** Parte del tempo in cui lavorano, da 0 a 1. */
  busy: number;
  /** Ingrediente che manca; assente se a limitare sono le fabbriche. */
  short?: number;
}

/** Pezzi all'ora. */
export interface Flow {
  factories: FactoryFlow[];
  imports: Amount[];
  /** Ciò che resta da vendere, risorse grezze escluse. */
  exports: Amount[];
  /** Risorse grezze estratte e non lavorate. */
  waste: Amount[];
}

/** Fa scorrere le risorse dalle meno alle più lavorate. Con `buy` ciò che manca si importa, altrimenti rallenta le fabbriche. */
export function flowOf(plan: Plan, recipes: Recipes, buy: boolean): Flow {
  const stock = new Map<number, number>();
  const imports = new Map<number, number>();
  const add = (map: Map<number, number>, type: number, amount: number) => map.set(type, (map.get(type) ?? 0) + amount);
  for (const e of plan.extractors) add(stock, e.resource, e.perHour);
  const ordered = plan.factories.filter((f) => f.count > 0 && recipes.has(f.product)).sort((a, b) => tierOf(a.product, recipes) - tierOf(b.product, recipes));
  const factories = ordered.map(({ product, count }): FactoryFlow => {
    const { inputs, output, time } = recipes.get(product)!;
    const full = (count * HOUR) / time;
    let cycles = full;
    let short: number | undefined;
    // Le risorse grezze si estraggono e basta: non conviene mai importarle.
    for (const [type, amount] of inputs) {
      const possible = (stock.get(type) ?? 0) / amount;
      if (possible < cycles && !(buy && recipes.has(type))) [cycles, short] = [possible, type];
    }
    for (const [type, amount] of inputs) {
      const missing = Math.max(0, cycles * amount - (stock.get(type) ?? 0));
      if (missing > 0) add(imports, type, missing);
      stock.set(type, Math.max(0, (stock.get(type) ?? 0) - cycles * amount));
    }
    add(stock, product, cycles * output[1]);
    return { product, count, perHour: cycles * output[1], busy: full ? cycles / full : 0, short };
  });
  const left = [...stock].filter(([, amount]) => amount > 1e-6);
  return { factories, imports: [...imports], exports: left.filter(([type]) => recipes.has(type)), waste: left.filter(([type]) => !recipes.has(type)) };
}

/** Fabbriche necessarie per lavorare tutto ciò che si estrae fino al prodotto. */
export function factoriesFor(product: number, extractors: Plan['extractors'], recipes: Recipes): Plan['factories'] {
  const chain = new Set<number>();
  const visit = (type: number) => {
    if (!recipes.has(type)) return;
    recipes.get(type)!.inputs.forEach(([input]) => visit(input));
    chain.add(type);
  };
  visit(product);
  const plan: Plan = { level: 5, extractors, factories: [], storages: 0, launchpads: 0, linkKm: 0 };
  for (const type of chain) {
    // Con fabbriche a volontà il limite sono gli ingredienti: da lì si ricava quante ne servono davvero.
    const { perHour } = flowOf({ ...plan, factories: [...plan.factories, { product: type, count: 1000 }] }, recipes, false).factories.find((f) => f.product === type)!;
    const { output, time } = recipes.get(type)!;
    plan.factories.push({ product: type, count: Math.max(1, Math.ceil((perHour * time) / (HOUR * output[1]) - 1e-6)) });
  }
  return plan.factories;
}

/** Quante fabbriche dello stesso prodotto entrano nella colonia, oltre a ciò che c'è già. */
export function mostFactories(product: number, plan: Plan, recipes: Recipes): number {
  let count = 0;
  while (count < 100 && usageOf({ ...plan, factories: [{ product, count: count + 1 }] }, recipes).fits) count++;
  return count;
}

// Soldi

export interface PlanetPrices {
  /** ISK per pezzo quando si vende e quando si compra, o undefined se non ci sono ordini. */
  sell: (type: number) => number | undefined;
  buy: (type: number) => number | undefined;
}

export const customsTax = (type: number, recipes: Recipes, rate: number, way: 'in' | 'out'): number =>
  TAX_BASE[tierOf(type, recipes)] * rate * (way === 'in' ? IMPORT_SHARE : 1);

export interface Money {
  /** ISK all'ora. */
  income: number;
  purchases: number;
  customs: number;
  sales: number;
  net: number;
  /** Prodotti o ingredienti senza un prezzo: il conto non è completo. */
  unknown: number[];
}

/** `rate` è la tassa mostrata dall'ufficio doganale, `fee` la parte del ricavo che va in tasse di vendita. */
export function moneyOf(flow: Flow, recipes: Recipes, prices: PlanetPrices, rate: number, fee: number): Money {
  const unknown = [...flow.exports.filter(([t]) => !prices.sell(t)), ...flow.imports.filter(([t]) => !prices.buy(t))].map(([t]) => t);
  const income = sum(flow.exports.map(([t, n]) => n * (prices.sell(t) ?? 0)));
  const purchases = sum(flow.imports.map(([t, n]) => n * (prices.buy(t) ?? 0)));
  const customs = sum(flow.exports.map(([t, n]) => n * customsTax(t, recipes, rate, 'out'))) + sum(flow.imports.map(([t, n]) => n * customsTax(t, recipes, rate, 'in')));
  const sales = income * fee;
  return { income, purchases, customs, sales, net: income - purchases - customs - sales, unknown };
}

// Colonie vere

/** La parte delle API che serve qui. */
export interface PinData {
  type_id: number;
  schematic_id?: number;
  factory_details?: { schematic_id: number };
  install_time?: string;
  expiry_time?: string;
  contents?: { type_id: number; amount: number }[];
  extractor_details?: { heads: unknown[]; cycle_time?: number; product_type_id?: number; qty_per_cycle?: number };
}

export interface Extractor {
  resource: number;
  heads: number;
  program: Program;
  started: number;
  ends: number;
  /** Media all'ora su tutto il programma. */
  perHour: number;
}

export interface ColonyState {
  extractors: Extractor[];
  plan: Plan;
  /** Estrattori senza un programma avviato. */
  idle: number;
  /** Metri cubi occupati e disponibili quando CCP ha aggiornato i dati. */
  stored: number;
  room: number;
}

export function readColony(pins: PinData[], level: number, schematics: Schematic[], volumeOf: (type: number) => number): ColonyState {
  const products = new Map(schematics.map((s) => [s.id, s.output[0]]));
  const extractors: Extractor[] = [];
  const counts = new Map<number, number>();
  let [idle, stored, room, storages, launchpads] = [0, 0, 0, 0, 0];
  for (const pin of pins) {
    const details = pin.extractor_details;
    if (details) {
      const { product_type_id: resource, qty_per_cycle: base, cycle_time: cycle } = details;
      if (!resource || !base || !cycle || !pin.install_time || !pin.expiry_time) {
        idle++;
        continue;
      }
      const [started, ends] = [Date.parse(pin.install_time), Date.parse(pin.expiry_time)];
      const program = { base, cycle, length: (ends - started) / 1000 };
      extractors.push({ resource, heads: details.heads.length, program, started, ends, perHour: averageRate(program) });
      continue;
    }
    const product = products.get(pin.schematic_id ?? pin.factory_details?.schematic_id ?? 0);
    if (product) counts.set(product, (counts.get(product) ?? 0) + 1);
    const space = STORAGES.has(pin.type_id) ? STORAGE_ROOM : LAUNCHPADS.has(pin.type_id) ? LAUNCHPAD_ROOM : COMMANDS.has(pin.type_id) ? COMMAND_ROOM : 0;
    if (!space) continue;
    if (space === STORAGE_ROOM) storages++;
    if (space === LAUNCHPAD_ROOM) launchpads++;
    // La Command Center di solito non è collegata: non si riempie da sola.
    if (space === COMMAND_ROOM) continue;
    room += space;
    stored += sum((pin.contents ?? []).map((c) => c.amount * volumeOf(c.type_id)));
  }
  const plan: Plan = {
    level, storages, launchpads, linkKm: 0,
    extractors: extractors.map(({ resource, perHour, heads }) => ({ resource, perHour, heads })),
    factories: [...counts].map(([product, count]) => ({ product, count })),
  };
  return { extractors, plan, idle, stored, room };
}

/**
 * Quando i magazzini saranno pieni, più o meno: si parte dall'ultimo aggiornamento di CCP e si aggiunge ciò che la
 * colonia produce in media. Undefined se gli estrattori si fermano prima, o se non si accumula niente.
 */
export function fullAt(state: ColonyState, flow: Flow, updated: number, volumeOf: (type: number) => number): number | undefined {
  if (!state.room || !state.extractors.length) return undefined;
  const perHour = sum([...flow.exports, ...flow.waste].map(([type, amount]) => amount * volumeOf(type)));
  if (perHour <= 0) return undefined;
  const full = updated + (Math.max(0, state.room - state.stored) / perHour) * HOUR * 1000;
  return full < Math.max(...state.extractors.map((e) => e.ends)) ? full : undefined;
}

/** Oltre questa differenza vale la pena spostare le testine. */
const UNEVEN = 0.15;

/** Risorsa estratta in eccesso rispetto a quanto le fabbriche riescono a usare. */
export function surplusOf(plan: Plan, flow: Flow): { resource: number; share: number } | undefined {
  const [worst] = flow.waste.map(([resource, amount]) => ({ resource, share: amount / sum(plan.extractors.filter((e) => e.resource === resource).map((e) => e.perHour)) }))
    .sort((a, b) => b.share - a.share);
  return worst && worst.share > UNEVEN ? worst : undefined;
}
