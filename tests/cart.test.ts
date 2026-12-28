import assert from 'node:assert/strict';
import { test } from 'node:test';
import { planCart, shortestRound } from '../src/lib/domain/buying.ts';
import type { Order } from '../src/lib/domain/market.ts';

const order = (price: number, volume: number, station: number, minVolume = 1): Order => ({ price, volume, minVolume, station, systemId: station, range: 'region' });
const near = (id: number) => id;
const plan = (lines: [number, number][], books: Record<number, Order[]>, stops = 3, jumps = 50) =>
  planCart(lines.map(([typeId, quantity]) => ({ typeId, quantity })), (t) => books[t] ?? [], near, jumps, stops);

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
  const plans = plan(lines, books, 3, 99);
  assert.ok(performance.now() - started < 3000);
  for (const p of plans) {
    assert.ok(Math.abs(p.cost - p.stops.reduce((sum, s) => sum + s.cost, 0)) < 1e-6);
    for (const [typeId, quantity] of lines) {
      const bought = p.stops.flatMap((s) => s.lines).filter((l) => l.typeId === typeId).reduce((sum, l) => sum + l.pieces, 0);
      assert.equal(bought + (p.missing.find((m) => m.typeId === typeId)?.quantity ?? 0), quantity);
    }
  }
  plans.slice(1).forEach((p, i) => assert.ok(p.found > plans[i].found || p.cost < plans[i].cost));
});

test('carrello: le fermate si visitano nell\'ordine più corto', () => {
  const hops = (a: number, b: number) => Math.abs(a - b);
  assert.deepEqual(shortestRound([{ systemId: 9 }, { systemId: 2 }, { systemId: 5 }], 1, hops).map((s) => s.systemId), [2, 5, 9]);
});
