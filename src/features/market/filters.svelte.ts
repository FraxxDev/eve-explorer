/** Filtri del catalogo. Restano impostati passando da una sezione all'altra. */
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
  { name: 'A tempo limitato', metas: [19] },
];

/** Fasce di prezzo medio, estremo superiore escluso. */
export const PRICES = [
  { name: 'Fino a 1 M', from: 0, to: MILLION },
  { name: 'Da 1 a 10 M', from: MILLION, to: 10 * MILLION },
  { name: 'Da 10 a 100 M', from: 10 * MILLION, to: 100 * MILLION },
  { name: 'Da 100 M a 1 B', from: 100 * MILLION, to: 1000 * MILLION },
  { name: 'Oltre 1 B', from: 1000 * MILLION, to: Infinity },
];

export const ORDERS = ['Nome', 'Dal più caro', 'Dal più economico'];

export const NO_FILTERS = { text: '', tier: '', price: '' };
export const filters = $state({ ...NO_FILTERS, order: ORDERS[0] });
