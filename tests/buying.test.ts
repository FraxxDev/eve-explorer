import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fill, sellersNear } from '../src/lib/domain/buying.ts';
import type { Order } from '../src/lib/domain/market.ts';

const order = (price: number, volume: number, station: number, systemId = station, minVolume = 1): Order => ({ price, volume, minVolume, station, systemId, range: 'region' });

test('compra dai più economici e rispetta il minimo di pezzi', () => {
  assert.deepEqual(fill([order(12, 10, 1), order(10, 3, 1)], 5), { pieces: 5, cost: 54 });
  assert.deepEqual(fill([order(5, 100, 1, 1, 50), order(10, 3, 1)], 2), { pieces: 2, cost: 20 });
  assert.deepEqual(fill([order(10, 3, 1)], 5), { pieces: 3, cost: 30 });
});

test('venditori vicini: prima chi ha tutto, poi per prezzo e distanza', () => {
  const jumps = (id: number) => ({ 1: 0, 2: 4, 3: 4, 4: 9, 5: Infinity })[id] ?? Infinity;
  const orders = [order(20, 5, 1), order(10, 5, 2), order(1, 2, 3), order(5, 5, 4), order(1, 99, 5)];
  assert.deepEqual(sellersNear(orders, 5, jumps, 5).map((s) => [s.station, s.pieces, s.cost, s.jumps]), [[2, 5, 50, 4], [1, 5, 100, 0], [3, 2, 2, 4]]);
  assert.equal(sellersNear(orders, 5, jumps, 9)[0].station, 4);
  assert.deepEqual(sellersNear([], 5, jumps, 9), []);
});

test('a parità di costo vince la più vicina', () => {
  const jumps = (id: number) => id;
  assert.deepEqual(sellersNear([order(10, 5, 3), order(10, 5, 1)], 1, jumps, 5).map((s) => s.station), [1, 3]);
});
