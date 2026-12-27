import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Ore } from '../src/lib/data/types.ts';
import { oreValue, refineTax, refineYield, sortOres, sumMined, type OreValue } from '../src/lib/domain/mining.ts';

const near = (actual: number | undefined, expected: number) => assert.ok(Math.abs(actual! - expected) < 1e-9 * Math.max(1, Math.abs(expected)), `${actual} invece di ${expected}`);
const ore: Ore = { id: 18, kind: 'ore', batch: 100, compressed: 62528, yields: [[34, 175], [36, 70]] };

test('resa: base della stazione e tre skill', () => {
  assert.equal(refineYield(0.5, 0, 0, 0), 0.5);
  // 0,5 × 1,15 × 1,10 × 1,10 = 0,69575.
  near(refineYield(0.5, 5, 5, 5), 0.69575);
  // 0,3 × 1,09 × 1,04 = 0,34008.
  near(refineYield(0.3, 3, 2, 0), 0.34008);
});

test('tassa di raffinazione: 5% senza standing, zero da 6,67', () => {
  assert.equal(refineTax(0), 0.05);
  near(refineTax(3.335), 0.025);
  assert.equal(refineTax(6.67), 0);
  assert.equal(refineTax(10), 0);
  assert.equal(refineTax(-5), 0.05);
});

test('valore per m³ estratto, anche per il compresso', () => {
  const prices: Record<number, number> = { 18: 10.5, 62528: 14, 34: 4, 36: 50 };
  const value = oreValue(ore, 0.35, (type) => prices[type], 1, 0.5);
  near(value.raw, 30);
  near(value.compressed, 40);
  // 175 × 4 + 70 × 50 = 4200 ogni 100 pezzi: 42 l'uno, metà = 21, diviso 0,35 m³ = 60.
  near(value.minerals, 60);
  assert.deepEqual([value.best, value.top], ['minerals', value.minerals]);
  near(oreValue(ore, 0.35, (type) => prices[type], 0.9, 0.5).raw, 27);
});

test('senza compratori non c\'è un valore', () => {
  assert.deepEqual(oreValue(ore, 0.35, () => 0, 1, 0.5), { raw: undefined, compressed: undefined, minerals: undefined });
  assert.equal(oreValue(ore, 0.35, (type) => (type === 34 ? 4 : 0), 1, 0.5).minerals, undefined, 'manca un minerale');
  const gas: Ore = { id: 25268, kind: 'gas', batch: 1, compressed: 62396, yields: [] };
  const value = oreValue(gas, 10, () => 500, 1, 0.5);
  assert.deepEqual([value.raw, value.minerals], [50, undefined]);
});

test('ordine: chi non ha dati resta in fondo nei due versi', () => {
  const row = (name: string, top?: number) => ({ name, value: { top } as OreValue });
  const rows = [row('Arkonor'), row('Veldspar', 100), row('Kernite', 300)];
  assert.deepEqual(sortOres(rows, 'top', false).map((r) => r.name), ['Kernite', 'Veldspar', 'Arkonor']);
  assert.deepEqual(sortOres(rows, 'top', true).map((r) => r.name), ['Veldspar', 'Kernite', 'Arkonor']);
  assert.deepEqual(sortOres(rows, 'name', false).map((r) => r.name), ['Veldspar', 'Kernite', 'Arkonor']);
});

test('registro: somme per giorno, minerale e sistema', () => {
  const entries = [
    { date: '2026-12-27', solar_system_id: 1, type_id: 18, quantity: 1000 },
    { date: '2026-12-28', solar_system_id: 1, type_id: 18, quantity: 200 },
    { date: '2026-12-28', solar_system_id: 2, type_id: 99, quantity: 10 },
  ];
  const volumeOf = (type: number) => (type === 18 ? 0.5 : 2);
  const perM3 = (type: number) => (type === 18 ? 60 : undefined);
  const days = sumMined(entries, volumeOf, perM3, 'day');
  assert.deepEqual(days.get('2026-12-27'), { units: 1000, volume: 500, value: 30_000, unpriced: 0 });
  assert.deepEqual(days.get('2026-12-28'), { units: 210, volume: 120, value: 6000, unpriced: 20 });
  assert.equal(sumMined(entries, volumeOf, perM3, 'ore').get('18')!.value, 36_000);
  assert.deepEqual([...sumMined(entries, volumeOf, perM3, 'system').keys()], ['1', '2']);
  assert.deepEqual([...sumMined(entries, volumeOf, perM3).values()], [{ units: 1210, volume: 620, value: 36_000, unpriced: 20 }]);
});
