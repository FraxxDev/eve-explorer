/** Calcolatore dei progetti: scelte dell'utente, prezzi e risultato, condivisi dalle sue schede. */
import { adjustedPrices, costIndices, priceHistory, type CostIndex } from '../../../lib/api/esi.ts';
import { bulkPrices, type BulkPrice } from '../../../lib/api/fuzzwork.ts';
import { HUBS } from '../../../lib/config.ts';
import type { Blueprint } from '../../../lib/data/types.ts';
import { COMPLEX_SAVING, estimatedValue, isReaction, jobCost, jobMaterials, jobSeconds, MAX_ME, MAX_TE, NPC_TAX, outcome, priced, totalOf } from '../../../lib/domain/industry.ts';
import { salesTax, type DayPrice } from '../../../lib/domain/market.ts';
import { brokerFee, listingFrom } from '../../../lib/domain/selling.ts';
import { game } from '../../../lib/state/game.svelte.ts';
import { settings } from '../../../lib/state/settings.svelte.ts';
import { explain } from '../../../lib/state/personal.svelte.ts';
import { levelOf } from './skills.ts';

const MAX_RUNS = 1_000_000;
/** Un campo vuoto o fuori misura torna nei limiti. */
export const within = (value: number | null | undefined, low: number, high: number): number => Math.max(low, Math.min(high, Number(value) || 0));

/** Resta anche passando da una sezione all'altra. */
class Choice {
  recipe = $state.raw<Blueprint | undefined>();
  runs = $state<number | null>(1);
  me = $state<number | null>(0);
  te = $state<number | null>(0);

  pick(recipe: Blueprint, me = 0, te = 0, runs = 1): void {
    [this.recipe, this.me, this.te, this.runs] = [recipe, me, te, runs];
  }
}
export const choice = new Choice();

export class Calculation {
  private quotes = $state.raw<{ key: string; prices: Record<number, BulkPrice> } | undefined>();
  private history = $state.raw<{ key: string; days: DayPrice[] } | undefined>();
  private adjusted = $state.raw<Record<number, number> | undefined>();
  private indices = $state.raw<Record<number, CostIndex> | undefined>();
  priceFailure = $state('');
  costFailure = $state('');
  private attempt = $state(0);

  hub = $derived(HUBS.find((h) => h.name === settings.marketHub) ?? HUBS[0]);
  system = $derived(game.graph.get(settings.industrySystem || settings.homeSystem));
  runs = $derived(Math.floor(within(choice.runs, 1, MAX_RUNS)));
  reaction = $derived(!!choice.recipe && isReaction(choice.recipe));
  /** Le reazioni si fanno solo nelle raffinerie dei giocatori. */
  place = $derived(this.reaction ? 'structure' as const : settings.industryPlace);
  index = $derived(this.system && this.indices?.[this.system.id]?.[this.reaction ? 'reaction' : 'manufacturing']);

  private key = $derived(`${this.hub.station}:${choice.recipe?.id}`);
  private prices = $derived(this.quotes?.key === this.key ? this.quotes!.prices : undefined);
  loading = $derived(!this.prices && !this.priceFailure);

  buyFee = $derived(settings.industryBuying === 'order' ? brokerFee(levelOf('broker')) : 0);
  lines = $derived.by(() => {
    const { recipe } = choice;
    if (!recipe) return [];
    const amounts = jobMaterials(recipe, this.runs, within(choice.me, 0, MAX_ME), this.place === 'complex' ? COMPLEX_SAVING : 0);
    return priced(amounts, (type) => this.prices?.[type]?.[settings.industryBuying === 'now' ? 'sell' : 'buy']);
  });
  missing = $derived(this.prices ? this.lines.filter((l) => l.price === undefined).map((l) => l.type) : []);
  materials = $derived(totalOf(this.lines));

  seconds = $derived(choice.recipe ? jobSeconds(choice.recipe, this.runs, within(choice.te, 0, MAX_TE), levelOf('industrySkill'), levelOf('industryAdvanced')) : 0);
  value = $derived(choice.recipe && this.adjusted && estimatedValue(choice.recipe, this.runs, this.adjusted));
  job = $derived(this.value === undefined || this.index === undefined ? undefined : jobCost(this.value, {
    index: this.index, alpha: settings.industryAlpha,
    discount: this.place === 'station' ? 0 : within(settings.industryDiscount, 0, 100) / 100,
    tax: this.place === 'station' ? NPC_TAX : within(settings.industryTax, 0, 100) / 100,
  }));
  /** Il costo del lavoro non si può sapere, ora che i dati ci sono. */
  jobUnknown = $derived(!!this.adjusted && !!this.indices && this.job === undefined);
  costs = $derived(this.materials === undefined || this.job === undefined ? undefined : this.materials * (1 + this.buyFee) + this.job);

  units = $derived((choice.recipe?.output[1] ?? 0) * this.runs);
  private product = $derived(choice.recipe && this.prices?.[choice.recipe.output[0]]);
  private tax = $derived(salesTax(levelOf('accounting')));
  now = $derived(outcome(this.product?.buy, this.units, 1 - this.tax, this.costs, this.seconds));
  order = $derived(outcome(this.product?.sell, this.units, 1 - this.tax - brokerFee(levelOf('broker')), this.costs, this.seconds));

  /** Pezzi richiesti adesso nella stazione, quando non bastano per vendere tutto. */
  shortDemand = $derived(this.product?.buy && this.product.wanted < this.units ? this.product.wanted : undefined);
  /** Giorni per vendere tutto con un proprio ordine. Infinito se non si scambia niente. */
  days = $derived.by(() => {
    if (this.history?.key !== this.key) return undefined;
    return this.units / (listingFrom(this.history.days, undefined, Date.now())?.daily ?? 0);
  });

  /** Da creare nell'avvio di un componente. */
  constructor() {
    $effect(() => {
      void this.attempt;
      this.costFailure = '';
      Promise.all([adjustedPrices(), costIndices()]).then(
        ([adjusted, indices]) => ([this.adjusted, this.indices] = [adjusted, indices]),
        (e) => (this.costFailure = explain(e)),
      );
    });
    $effect(() => {
      void this.attempt;
      const { key, hub } = this;
      const { recipe } = choice;
      this.priceFailure = '';
      if (!recipe) return;
      const product = recipe.output[0];
      let current = true;
      bulkPrices(hub.station, [product, ...recipe.materials.map(([type]) => type)]).then(
        (prices) => { if (current) this.quotes = { key, prices }; },
        (e) => { if (current) this.priceFailure = explain(e); },
      );
      // Senza storico manca solo l'avviso sulle quantità.
      priceHistory(hub.region, product).then((days) => { if (current) this.history = { key, days }; }, () => undefined);
      return () => (current = false);
    });
  }

  retry = () => this.attempt++;
}
