import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nameable, placesOf, sellable, worthOf, type AssetRow } from '../src/lib/domain/assets.ts';

const row = (item_id: number, type_id: number, location_id: number, extra: Partial<AssetRow> = {}): AssetRow =>
  ({ item_id, type_id, location_id, quantity: 1, location_flag: 'Hangar', location_type: 'item', is_singleton: false, ...extra });
const STATION = 60003760;
const rows = [
  row(1, 34, STATION, { quantity: 100 }), row(2, 34, STATION, { quantity: 50 }),
  // Nave con un modulo montato e un contenitore nella stiva.
  row(3, 605, STATION, { is_singleton: true }), row(4, 22177, 3, { is_singleton: true, location_flag: 'MedSlot0' }),
  row(5, 3293, 3, { is_singleton: true, location_flag: 'Cargo' }), row(6, 35, 5, { quantity: 10 }),
  // Copia di un progetto in una struttura non leggibile.
  row(7, 999, 1_040_000_000_000, { is_singleton: true, is_blueprint_copy: true }),
  row(8, 36, 2004, { location_flag: 'AssetSafety' }),
];

test('luoghi, contenuto annidato e pile sommate', () => {
  const places = placesOf(rows);
  assert.deepEqual(places.map((p) => [p.id, p.safety]).sort((a, b) => Number(a[0]) - Number(b[0])), [[2004, true], [STATION, false], [1_040_000_000_000, false]]);
  const jita = places.find((p) => p.id === STATION)!;
  assert.equal(jita.items.find((i) => i.type === 34)!.quantity, 150);
  const ship = jita.items.find((i) => i.type === 605)!;
  assert.deepEqual(ship.inside.map((i) => [i.type, i.fitted]), [[22177, true], [3293, false]]);
  assert.equal(ship.inside[1].inside[0].quantity, 10);
  assert.deepEqual(nameable(places, (t) => t === 605).sort(), [3, 5]);
});

test('valore con il contenuto; le copie dei progetti non contano', () => {
  const price: Record<number, number> = { 34: 5, 605: 300, 22177: 50, 35: 10, 999: 1e6 };
  const places = placesOf(rows);
  const worth = (id: number) => worthOf(places.find((p) => p.id === id)!.items, (t) => price[t] ?? 0, () => 1);
  assert.deepEqual(worth(STATION), { value: 150 * 5 + 300 + 50 + 100, volume: 150 + 1 + 1 + 1 + 10, pieces: 163, unpriced: 1 });
  assert.deepEqual(worth(1_040_000_000_000), { value: 0, volume: 1, pieces: 1, unpriced: 0 });
});

test('da vendere: solo ciò che il mercato accetta', () => {
  assert.deepEqual([...sellable(placesOf(rows).find((p) => p.id === STATION)!.items)], [[34, 150], [35, 10]]);
});
