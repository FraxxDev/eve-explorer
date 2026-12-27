/** Filtri del catalogo. Restano impostati passando da una sezione all'altra. */
import { t } from '../../lib/i18n/index.ts';

const MILLION = 1e6;

/** Livelli tecnologici: i codici sono i metaGroupID di CCP. */
export const TIERS = [
  { name: 'Tech I', metas: [1, 54] },
  { name: 'Tech II', metas: [2, 53] },
  { name: 'Tech III', metas: [14] },
  { name: 'Storyline', metas: [3] },
  { name: 'Faction', metas: [4, 52] },
  { name: 'Deadspace', metas: [6] },
  { name: 'Officer', metas: [5] },
  { name: 'Abyssal', metas: [15] },
  { name: 'Premium', metas: [17] },
  { name: 'Limited time', metas: [19] },
].map((tier) => ({ ...tier, label: tier.name === 'Limited time' ? t.market.limitedTime : tier.name }));

/** Fasce di prezzo medio, estremo superiore escluso. */
export const PRICES = [
  { name: 'upTo1M', label: t.market.prices.upTo1M, from: 0, to: MILLION },
  { name: 'to10M', label: t.market.prices.to10M, from: MILLION, to: 10 * MILLION },
  { name: 'to100M', label: t.market.prices.to100M, from: 10 * MILLION, to: 100 * MILLION },
  { name: 'to1B', label: t.market.prices.to1B, from: 100 * MILLION, to: 1000 * MILLION },
  { name: 'over1B', label: t.market.prices.over1B, from: 1000 * MILLION, to: Infinity },
];

export const ORDERS = [
  { id: 'name', label: t.market.orders.name },
  { id: 'dearest', label: t.market.orders.dearest },
  { id: 'cheapest', label: t.market.orders.cheapest },
];

export const NO_FILTERS = { text: '', tier: '', price: '' };
export const filters = $state({ ...NO_FILTERS, order: ORDERS[0].id });
