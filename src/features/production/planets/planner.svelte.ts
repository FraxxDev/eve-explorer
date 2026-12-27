/** Calcolatore dei pianeti: prodotto scelto, colonia da progettare, prezzi e guadagno. */
import { priceHistory } from '../../../lib/api/esi.ts';
import { bulkPrices, type BulkPrice } from '../../../lib/api/fuzzwork.ts';
import { HUBS } from '../../../lib/config.ts';
import type { ProductionData } from '../../../lib/data/types.ts';
import { lastDays, salesTax } from '../../../lib/domain/market.ts';
import { factoriesFor, flowOf, moneyOf, mostFactories, planetsFor, recipesOf, resourcesFor, usageOf, type Plan, type PlanetPrices, type Recipes } from '../../../lib/domain/planets.ts';
import { brokerFee } from '../../../lib/domain/selling.ts';
import type { MyColony } from '../../../lib/state/colonies.svelte.ts';
import { settings } from '../../../lib/state/settings.svelte.ts';

/** Estrarre tutto sul pianeta, oppure comprare gli ingredienti e fare solo da fabbrica. */
export type Mode = 'extract' | 'factory';

/** Valori di partenza finché non si scrivono quelli letti nel gioco. */
const EXAMPLE = { perHour: 12_000, heads: 5 };
/** Distanza media tra due strutture su un pianeta di grandezza comune. */
const LINK_KM = 100;
const VOLUME_DAYS = 14;
const COOLANT = 9832;

export const hub = () => HUBS.find((h) => h.name === settings.marketHub) ?? HUBS[0];
export const saleFee = () => salesTax(settings.accounting) + (settings.planetsOrders ? brokerFee(settings.broker) : 0);

class Planner {
  product = $state(COOLANT);
  mode = $state<Mode>('extract');
  /** Resa e testine per risorsa. Restano passando da un prodotto all'altro. */
  yields = $state<Record<number, { perHour: number; heads: number }>>({});
  /** Fabbriche scelte a mano; vuoto = quelle consigliate. */
  counts = $state<Record<number, number>>({});
  launchpads = $state(1);
  storages = $state(0);
  linkKm = $state(LINK_KM);
  /** Base e durata del programma mostrato nel grafico. */
  program = $state({ base: 5000, hours: 48 });
  resource = $state<number | undefined>();
  recipes = $state.raw<Recipes>(new Map());
  prices = $state.raw<Record<number, BulkPrice> | undefined>();
  priceFailure = $state('');

  start({ schematics }: ProductionData): void {
    this.recipes = recipesOf(schematics);
  }

  resources = $derived(resourcesFor(this.product, this.recipes));
  /** Pianeti che da soli bastano per il prodotto. */
  kinds = $derived(planetsFor(this.product, this.recipes));
  extracting = $derived(this.mode === 'extract' && this.kinds.length > 0);
  yieldOf = (resource: number) => this.yields[resource] ?? EXAMPLE;

  /** Colonia senza le fabbriche. */
  private bare = $derived<Plan>({
    level: settings.planetsLevel, factories: [], storages: this.storages || 0, launchpads: this.launchpads || 0, linkKm: this.linkKm || 0,
    extractors: this.extracting ? this.resources.map((resource) => ({ resource, perHour: this.yieldOf(resource).perHour || 0, heads: this.yieldOf(resource).heads || 0 })) : [],
  });
  advised = $derived(this.extracting ? factoriesFor(this.product, this.bare.extractors, this.recipes)
    : [{ product: this.product, count: mostFactories(this.product, this.bare, this.recipes) }]);
  plan = $derived<Plan>({ ...this.bare, factories: this.advised.map(({ product, count }) => ({ product, count: this.counts[product] ?? count })) });
  usage = $derived(usageOf(this.plan, this.recipes));
  flow = $derived(flowOf(this.plan, this.recipes, !this.extracting));

  market = $derived<PlanetPrices>({
    sell: (type) => (settings.planetsOrders ? this.prices?.[type]?.sell : this.prices?.[type]?.buy) || undefined,
    buy: (type) => this.prices?.[type]?.sell || undefined,
  });
  money = $derived(moneyOf(this.flow, this.recipes, this.market, (settings.planetsTax || 0) / 100, saleFee()));

  choose(product: number): void {
    this.product = product;
    this.counts = {};
  }

  /** Porta nel calcolatore una colonia vera. */
  copy({ state }: MyColony): void {
    const products = state.plan.factories.map((f) => f.product).filter((p) => this.recipes.has(p));
    const used = new Set(products.flatMap((p) => this.recipes.get(p)!.inputs.map(([input]) => input)));
    const last = products.find((p) => !used.has(p));
    if (last === undefined) return;
    this.product = last;
    this.mode = state.extractors.length ? 'extract' : 'factory';
    const yields: Planner['yields'] = {};
    for (const { resource, perHour, heads } of state.extractors) {
      const before = yields[resource] ?? { perHour: 0, heads: 0 };
      yields[resource] = { perHour: before.perHour + Math.round(perHour), heads: before.heads + heads };
    }
    this.yields = { ...this.yields, ...yields };
    this.counts = Object.fromEntries(state.plan.factories.map((f) => [f.product, f.count]));
    this.launchpads = state.plan.launchpads;
    this.storages = state.plan.storages;
    settings.planetsLevel = state.plan.level;
  }

  async loadPrices(station: number): Promise<void> {
    const types = [...new Set([...this.recipes].flatMap(([product, { inputs }]) => [product, ...inputs.map(([input]) => input)]))];
    try {
      const prices = await bulkPrices(station, types);
      if (station !== hub().station) return;
      this.prices = prices;
      this.priceFailure = '';
    } catch (error) {
      this.prices = undefined;
      this.priceFailure = error instanceof Error ? error.message : String(error);
    }
  }
}

export const planner = new Planner();

/** Pezzi scambiati in media ogni giorno nella regione dell'hub. */
export async function dailyVolume(region: number, type: number): Promise<number> {
  const recent = lastDays(await priceHistory(region, type), VOLUME_DAYS);
  return recent.reduce((total, d) => total + d.volume, 0) / VOLUME_DAYS;
}
