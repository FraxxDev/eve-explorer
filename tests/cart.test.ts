import assert from 'node:assert/strict';
import { test } from 'node:test';
import { planCart, shortestRound } from '../src/lib/domain/buying.ts';
import { Archive } from '../src/lib/domain/archive.ts';
import type { Order } from '../src/lib/domain/market.ts';
import { shoppingList } from '../src/lib/fitting/pricing.ts';

const order = (price: number, volume: number, station: number, minVolume = 1): Order => ({ price, volume, minVolume, station, systemId: station, range: 'region' });
/** Sistemi in fila: la partenza è 0, i negativi stanno dalla parte opposta. */
const line = (a: number, b: number) => Math.abs(a - b);
const plan = (lines: [number, number][], books: Record<number, Order[]>, stops = 3, jumps = 50, jumpCost = 0) =>
  planCart(lines.map(([typeId, quantity]) => ({ typeId, quantity })), (t) => books[t] ?? [], { from: 0, hops: line, maxJumps: jumps, maxStops: stops, jumpCost });

test('carrello: una fermata sola, poi di più solo se conviene', () => {
  const books = { 1: [order(10, 9, 1), order(5, 9, 2)], 2: [order(10, 9, 1), order(50, 9, 2)] };
  const plans = plan([[1, 2], [2, 2]], books);
  assert.deepEqual(plans.map((p) => [p.stops.map((s) => s.station), p.cost]), [[[1], 40], [[1, 2], 30]]);
  assert.deepEqual(plans[1].stops[1].lines, [{ typeId: 1, pieces: 2, cost: 10 }]);
  const same = { 1: [order(10, 9, 1), order(10, 9, 2)] };
  assert.equal(plan([[1, 2]], same).length, 1, 'una fermata in più senza guadagno non si propone');
  assert.equal(plan([[1, 2]], same)[0].stops[0].station, 1, 'a pari prezzo la più vicina');
});

test('carrello: trovare tutto conta più del prezzo, e ciò che manca si vede', () => {
  const books = { 1: [order(1, 9, 1), order(100, 9, 2)], 2: [order(100, 3, 2)] };
  const [one] = plan([[1, 1], [2, 5]], books);
  assert.equal(one.stops[0].station, 2);
  assert.deepEqual(one.missing, [{ typeId: 2, quantity: 2 }]);
  assert.deepEqual(plan([[3, 1]], books), []);
  assert.deepEqual(plan([[1, 1]], books, 3, 0), [], 'fuori dai salti scelti');
  assert.deepEqual(plan([[1, 0]], books), []);
});

test('carrello: gli stessi pezzi divisi tra due stazioni, con il minimo per ordine', () => {
  const plans = plan([[1, 10]], { 1: [order(5, 6, 1), order(6, 6, 2), order(1, 100, 3, 50)] });
  assert.equal(plans.length, 2);
  assert.deepEqual(plans[1].stops.map((s) => s.lines[0].pieces), [6, 4]);
  assert.equal(plans[1].cost, 54);
  assert.equal(plans[1].missing.length, 0);
});

test('carrello: i conti tornano e un elenco lungo resta veloce', () => {
  const books = Object.fromEntries(Array.from({ length: 50 }, (_, t) => [t, Array.from({ length: 200 }, (_, i) => order(100 + ((t * 31 + i * 17) % 97), 1 + ((t + i) % 9), 1 + ((t * 7 + i) % 90)))]));
  const lines = Array.from({ length: 50 }, (_, t): [number, number] => [t, 5]);
  const started = performance.now();
  const plans = plan(lines, books, 3, 99, 3);
  assert.ok(performance.now() - started < 3000);
  assert.equal(plans.filter((p) => p.best).length, 1);
  for (const p of plans) {
    assert.ok(Math.abs(p.cost - p.stops.reduce((sum, s) => sum + s.cost, 0)) < 1e-6);
    for (const [typeId, quantity] of lines) {
      const bought = p.stops.flatMap((s) => s.lines).filter((l) => l.typeId === typeId).reduce((sum, l) => sum + l.pieces, 0);
      assert.equal(bought + (p.missing.find((m) => m.typeId === typeId)?.quantity ?? 0), quantity);
    }
  }
  for (const p of plans) assert.equal(p.jumps, p.stops.reduce((sum, s) => sum + s.jumps, 0));
});

test('carrello: le fermate si visitano nell\'ordine più corto', () => {
  const hops = (a: number, b: number) => Math.abs(a - b);
  assert.deepEqual(shortestRound([{ systemId: 9 }, { systemId: 2 }, { systemId: 5 }], 1, hops).map((s) => s.systemId), [2, 5, 9]);
});

/** Jita (9) ha tutto, Rens (-9) ha l'oggetto 2 a `cheap`. */
const opposite = (cheap: number) => ({ 1: [order(1e6, 9, 9)], 2: [order(5e6, 9, 9), order(cheap, 9, -9)] });
const stationsOf = (plans: ReturnType<typeof plan>) => plans.map((p) => p.stops.map((s) => s.station));

test('carrello: due mercati opposti con un risparmio piccolo, vince la fermata unica', () => {
  const plans = plan([[1, 1], [2, 1]], opposite(4.5e6), 3, 50, 250_000);
  assert.deepEqual(stationsOf(plans), [[9]]);
  assert.equal(plans[0].jumps, 9);
  assert.equal(plan([[1, 1], [2, 1]], opposite(4.5e6)).length, 2, 'guardando solo il prezzo si propone lo stesso');
});

test('carrello: se il risparmio è grande vale il viaggio, e i salti sono quelli di tutto il percorso', () => {
  const books = { ...opposite(1), 2: [order(50e6, 9, 9), order(1e6, 9, -9)] };
  const plans = plan([[1, 1], [2, 1]], books, 3, 50, 250_000);
  assert.deepEqual(plans.map((p) => [p.stops.length, p.jumps, p.best]), [[1, 9, false], [2, 27, true]]);
  assert.deepEqual(plans[1].stops.map((s) => s.jumps), [9, 18]);
});

test('carrello: una stazione vicina un po\' più cara batte quella lontana', () => {
  const books = { 1: [order(1.2e6, 9, 1), order(1e6, 9, 20)] };
  assert.deepEqual(stationsOf(plan([[1, 1]], books, 3, 50, 250_000)), [[1]]);
  assert.deepEqual(stationsOf(plan([[1, 1]], books)), [[20]]);
});

test('carrello: una fermata in più nello stesso sistema costa come un salto', () => {
  const at = (price: number, station: number): Order => ({ ...order(price, 9, station), systemId: 3 });
  const books = (saving: number) => ({ 1: [at(1e6, 31)], 2: [at(1e6, 31), at(1e6 - saving, 32)] });
  assert.equal(plan([[1, 1], [2, 1]], books(1000), 3, 50, 250_000).length, 1);
  assert.equal(plan([[1, 1], [2, 1]], books(400_000), 3, 50, 250_000).length, 2);
});

test('carrello: per poca roba molto lontana si può scegliere di rinunciare', () => {
  const books = { 1: [order(1e6, 9, 2)], 2: [order(1e6, 9, 2)], 3: [order(1e6, 9, 2)], 4: [order(100, 9, 40)] };
  const lines: [number, number][] = [[1, 1], [2, 1], [3, 1], [4, 1]];
  const plans = plan(lines, books, 3, 50, 250_000);
  assert.deepEqual(plans.map((p) => [p.jumps, p.missing.length, p.best]), [[2, 1, false], [40, 0, true]]);
  // Anche quando un solo mercato lontano ha tutto: senza il piano leggero la scelta non si vedrebbe.
  const far = Object.fromEntries(Object.entries(books).map(([id, orders]) => [id, [...orders, order(1e6, 9, 40)]]));
  assert.deepEqual(plan(lines, far, 1, 50, 250_000).map((p) => [p.jumps, p.missing.length, p.best]), [[2, 1, false], [40, 0, true]]);
});

test('carrello: dove non si arriva non si compra', () => {
  const hops = (a: number, b: number) => (a !== 0 && a !== b ? Infinity : Math.abs(a - b));
  const books: Record<number, Order[]> = { 1: [order(1, 9, 1)], 2: [order(1, 9, 2)] };
  const plans = planCart([{ typeId: 1, quantity: 1 }, { typeId: 2, quantity: 1 }], (t) => books[t], { from: 0, hops, maxJumps: 9, maxStops: 3, jumpCost: 0 });
  assert.deepEqual(stationsOf(plans), [[1]]);
});

test('dal fit al carrello: nave, moduli uguali, cariche, droni e stiva con le quantità giuste', () => {
  const archive = new Archive();
  archive.modules.set(10, { capacity: 0.8 } as never).set(11, { capacity: 0.4 } as never);
  archive.charges.set(20, { volume: 0.1 } as never).set(21, { volume: 0.0025 } as never);
  const list = shoppingList({ ship: { type_id: 1 }, items: [
    { type_id: 10, slot: { type: 'high', index: 0 }, state: 'active', charge: { type_id: 20 } },
    { type_id: 11, slot: { type: 'high', index: 1 }, state: 'active', charge: { type_id: 21 } },
    { type_id: 12, slot: { type: 'low', index: 0 }, state: 'online' },
    { type_id: 12, slot: { type: 'low', index: 1 }, state: 'online' },
    { type_id: 13, slot: { type: 'drone_bay' }, quantity: 5, state: 'offline' },
    { type_id: 20, slot: { type: 'cargo' }, quantity: 8, state: 'offline' },
  ] } as never, archive.loadOf);
  assert.deepEqual([...list], [[1, 1], [10, 1], [20, 16], [11, 1], [21, 160], [12, 2], [13, 5]]);
});
