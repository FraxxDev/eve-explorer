import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { ProductionData } from '../src/lib/data/types.ts';
import { averageRate, customsTax, cycleFor, extraction, factoriesFor, flowOf, fullAt, moneyOf, mostFactories, planetsFor, programOf, rawPerUnit, readColony, recipesOf, resourcesFor, surplusOf, tierOf, usageOf, type Plan } from '../src/lib/domain/planets.ts';

const { schematics } = JSON.parse(readFileSync(new URL('../public/data/production.json', import.meta.url), 'utf8')) as ProductionData;
const recipes = recipesOf(schematics);
/** Superconductors (2): Plasmoids e Water, cioè Suspended Plasma e Aqueous Liquids. */
const [SUPER, PLASMOIDS, WATER, PLASMA, LIQUIDS] = [9838, 2389, 3645, 2308, 2268];
const NODE = 2867;
const NOW = 1_800_000_000_000;
const HOUR = 3_600_000;
const plan = (over: Partial<Plan> = {}): Plan => ({ level: 4, extractors: [], factories: [], storages: 0, launchpads: 0, linkKm: 0, ...over });
const both = (a: number, b: number) => [{ resource: PLASMA, perHour: a, heads: 5 }, { resource: LIQUIDS, perHour: b, heads: 5 }];

test('ricette: livelli, risorse e pianeti adatti', () => {
  assert.deepEqual([PLASMA, PLASMOIDS, SUPER, NODE].map((t) => tierOf(t, recipes)), [0, 1, 2, 4]);
  assert.deepEqual(resourcesFor(SUPER, recipes).sort(), [LIQUIDS, PLASMA].sort());
  // Solo le tempeste hanno insieme plasma e liquidi.
  assert.deepEqual(planetsFor(SUPER, recipes), ['storm']);
  assert.deepEqual(planetsFor(NODE, recipes), []);
  // 40 + 40 pezzi di livello 1, ognuno da 150 risorse, fanno 5 pezzi.
  assert.equal(rawPerUnit(SUPER, recipes), 2400);
});

test('estrattori: stessi numeri del codice pubblicato da CCP', () => {
  const cycles = extraction(6965, 1800, 95);
  assert.deepEqual(cycles.slice(0, 4), [24261, 20481, 16053, 13903]);
  assert.equal(cycles.reduce((a, b) => a + b, 0), 789314);
});

test('estrattori: programmi più lunghi, cicli più rari e meno resa all\'ora', () => {
  assert.deepEqual([1, 24, 25, 50, 100, 200, 336].map((h) => cycleFor(h) / 60), [15, 15, 30, 60, 120, 240, 240]);
  const rates = [24, 96, 336].map((h) => averageRate(programOf(10_000, h)));
  assert.ok(rates[0] > rates[1] && rates[1] > rates[2]);
});

test('flusso: il prodotto di livello 2 segue la risorsa più scarsa', () => {
  const run = (a: number, b: number, basics: number, advanced: number) =>
    flowOf(plan({ extractors: both(a, b), factories: [{ product: SUPER, count: advanced }, { product: PLASMOIDS, count: basics }, { product: WATER, count: basics }] }), recipes, false);
  const super2 = (f: ReturnType<typeof run>) => f.factories.find((x) => x.product === SUPER)!;
  // min(12000/6000, 6000/6000, 2) * 5
  const scarce = run(12_000, 6000, 2, 2);
  assert.equal(super2(scarce).perHour, 5);
  assert.equal(super2(scarce).short, WATER);
  assert.equal(super2(scarce).busy, 0.5);
  // Con le risorse in abbondanza contano le fabbriche avanzate...
  assert.equal(super2(run(24_000, 24_000, 4, 1)).perHour, 5);
  // ...ma anche quelle di base, che la formula più nota dimentica: una sola per risorsa ferma tutto a 5.
  const few = run(24_000, 24_000, 1, 4);
  assert.equal(super2(few).perHour, 5);
  assert.deepEqual(few.waste.sort(), [[PLASMA, 18_000], [LIQUIDS, 18_000]].sort());
});

test('flusso: comprare gli ingredienti riempie le fabbriche, le risorse grezze non si importano', () => {
  const factory = flowOf(plan({ factories: [{ product: SUPER, count: 3 }] }), recipes, true);
  assert.deepEqual(factory.exports, [[SUPER, 15]]);
  assert.deepEqual(factory.imports.sort(), [[PLASMOIDS, 120], [WATER, 120]].sort());
  assert.deepEqual(flowOf(plan({ factories: [{ product: PLASMOIDS, count: 1 }] }), recipes, true).imports, []);
});

test('fabbriche necessarie per ciò che si estrae', () => {
  assert.deepEqual(factoriesFor(SUPER, both(13_000, 12_000), recipes), [{ product: PLASMOIDS, count: 3 }, { product: WATER, count: 2 }, { product: SUPER, count: 2 }]);
});

test('colonia: CPU e Power Grid, collegamenti compresi', () => {
  const small = plan({ extractors: both(1, 1), factories: [{ product: PLASMOIDS, count: 1 }, { product: WATER, count: 1 }, { product: SUPER, count: 1 }], launchpads: 1, linkKm: 100 });
  const use = usageOf(small, recipes);
  // 2 estrattori, 10 testine, 2 di base, 1 avanzata, 1 launchpad, 5 collegamenti da 35 tf e 25 MW.
  assert.equal(use.cpu, 800 + 1100 + 400 + 500 + 3600 + 175);
  assert.equal(use.power, 5200 + 5500 + 1600 + 700 + 700 + 125);
  assert.equal(use.fits, true);
  assert.equal(usageOf({ ...small, level: 2 }, recipes).fits, false);
  const most = mostFactories(SUPER, plan({ launchpads: 1, linkKm: 100 }), recipes);
  assert.ok(usageOf(plan({ launchpads: 1, linkKm: 100, factories: [{ product: SUPER, count: most }] }), recipes).fits);
  assert.ok(!usageOf(plan({ launchpads: 1, linkKm: 100, factories: [{ product: SUPER, count: most + 1 }] }), recipes).fits);
});

test('guadagno: dogana, tasse di vendita e prezzi mancanti', () => {
  assert.equal(customsTax(SUPER, recipes, 0.1, 'out'), 720);
  assert.equal(customsTax(PLASMOIDS, recipes, 0.1, 'in'), 20);
  const flow = flowOf(plan({ factories: [{ product: SUPER, count: 1 }] }), recipes, true);
  const prices = { sell: () => 10_000, buy: () => 500 };
  // 5 venduti a 10.000; 80 comprati a 500; dogana 5*720 + 80*20; vendita 4%.
  assert.deepEqual(moneyOf(flow, recipes, prices, 0.1, 0.04), { income: 50_000, purchases: 40_000, customs: 5200, sales: 2000, net: 2800, unknown: [] });
  assert.deepEqual(moneyOf(flow, recipes, { ...prices, sell: () => undefined }, 0.1, 0.04).unknown, [SUPER]);
});

test('colonia vera: programmi, magazzini, riempimento e squilibrio', () => {
  const pin = (resource: number, base: number, hours = 24) => ({
    type_id: 3067, install_time: new Date(NOW).toISOString(), expiry_time: new Date(NOW + hours * HOUR).toISOString(),
    extractor_details: { heads: [1, 2, 3], cycle_time: 900, product_type_id: resource, qty_per_cycle: base },
  });
  const state = readColony([
    pin(PLASMA, 4000), pin(LIQUIDS, 1000), { type_id: 3067, extractor_details: { heads: [] } },
    { type_id: 2483, schematic_id: recipes.get(PLASMOIDS)!.id }, { type_id: 2557, contents: [{ type_id: PLASMOIDS, amount: 1000 }] },
  ], 3, schematics, () => 1);
  assert.equal(state.extractors.length, 2);
  assert.equal(state.idle, 1);
  assert.deepEqual([state.stored, state.room, state.plan.launchpads, state.plan.level], [1000, 10_000, 1, 3]);
  assert.deepEqual(state.plan.factories, [{ product: PLASMOIDS, count: 1 }]);
  const flow = flowOf(state.plan, recipes, false);
  assert.ok(surplusOf(state.plan, flow));
  // 9000 m³ liberi, 9000 pezzi da 1 m³ all'ora: pieno dopo un'ora. Se si ferma prima, non si riempie.
  const steady = { factories: [], imports: [], waste: [], exports: [[SUPER, 9000]] as [number, number][] };
  assert.equal(fullAt(state, steady, NOW, () => 1), NOW + HOUR);
  assert.equal(fullAt(state, { ...steady, exports: [[SUPER, 100]] }, NOW, () => 1), undefined);
});
