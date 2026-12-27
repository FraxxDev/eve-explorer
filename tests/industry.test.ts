import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Blueprint } from '../src/lib/data/types.ts';
import { estimatedValue, isFinished, jobCost, jobMaterials, jobProgress, jobSeconds, outcome, priced, sortJobs, stackBlueprints, totalOf } from '../src/lib/domain/industry.ts';

const near = (actual: number | undefined, expected: number) => assert.ok(Math.abs(actual! - expected) < 1e-6 * Math.max(1, Math.abs(expected)), `${actual} invece di ${expected}`);
const make = (over: Partial<Blueprint> = {}): Blueprint => ({ id: 1, activity: 1, time: 6000, output: [587, 1], materials: [[34, 32000], [35, 7], [36, 1]], ...over });

test('materiali: arrotondati sul lavoro intero, almeno uno per lancio', () => {
  assert.deepEqual(jobMaterials(make(), 1, 0), [[34, 32000], [35, 7], [36, 1]]);
  // 3 × 7 × 0,9 = 18,9 → 19, non 7 per lancio.
  assert.deepEqual(jobMaterials(make(), 3, 10), [[34, 86400], [35, 19], [36, 3]]);
  // 10 × 7 × 0,9 fa 63 esatti: l'errore dei decimali non deve portarlo a 64.
  assert.deepEqual(jobMaterials(make(), 10, 10)[1], [35, 63]);
  // 32000 × 0,9 × 0,99 = 28512.
  assert.deepEqual(jobMaterials(make(), 1, 10, 0.01)[0], [34, 28512]);
});

test('reazioni: niente ME, TE o skill Industry', () => {
  const reaction = make({ activity: 11, time: 360, output: [16672, 20], materials: [[16657, 100]] });
  assert.deepEqual(jobMaterials(reaction, 5, 10, 0.01), [[16657, 500]]);
  assert.equal(jobSeconds(reaction, 5, 20, 5, 5), 1800);
});

test('durata: TE e skill si moltiplicano', () => {
  assert.equal(jobSeconds(make(), 10, 0, 0, 0), 60_000);
  // 60000 × 0,8 × 0,8 × 0,85 = 32640.
  near(jobSeconds(make(), 10, 20, 5, 5), 32_640);
});

test('costo del lavoro: quantità base per i prezzi di CCP, poi indice e tasse', () => {
  const blueprint = make({ materials: [[34, 100], [35, 10]] });
  assert.equal(estimatedValue(blueprint, 2, { 34: 5, 35: 20 }), 1400);
  assert.equal(estimatedValue(blueprint, 2, { 34: 5 }), undefined);
  // 5% + 0,25% + 4% + 0,25% = 9,5%.
  near(jobCost(1_000_000, { index: 0.05, discount: 0, tax: 0.0025, alpha: true }), 95_000);
  // 5% × 0,97 + 1% + 4% = 9,85%.
  near(jobCost(1_000_000, { index: 0.05, discount: 0.03, tax: 0.01, alpha: false }), 98_500);
});

test('prezzi mancanti: niente totale e niente guadagno, mai zero', () => {
  const prices: Record<number, number> = { 34: 4, 35: 0 };
  const lines = priced([[34, 10], [35, 2], [36, 1]], (type) => prices[type]);
  assert.deepEqual(lines.map((l) => l.total), [40, undefined, undefined]);
  assert.equal(totalOf(lines), undefined);
  assert.equal(totalOf(lines.slice(0, 1)), 40);
  assert.deepEqual(outcome(0, 10, 0.9, 100, 60), {});
  assert.equal(outcome(100, 10, 0.9, undefined, 60).profit, undefined);
});

test('guadagno: totale, per pezzo e per ora', () => {
  // 1000 × 10 × 0,92 = 9200 di incasso; meno 5000 = 4200 in due ore.
  const result = outcome(1000, 10, 0.92, 5000, 7200);
  near(result.income, 9200);
  near(result.profit, 4200);
  near(result.perUnit, 420);
  near(result.perHour, 2100);
});

test('lavori: finiti in cima, pausa in fondo, annullati fuori', () => {
  const now = Date.parse('2026-12-28T12:00:00Z');
  const job = (id: number, status: string, end: string) => ({ id, status, start_date: '2026-12-28T10:00:00Z', end_date: end });
  const jobs = [
    job(1, 'paused', '2026-12-28T12:30:00Z'), job(2, 'active', '2026-12-28T18:00:00Z'), job(3, 'active', '2026-12-28T14:00:00Z'),
    job(4, 'active', '2026-12-28T11:59:00Z'), job(5, 'cancelled', '2026-12-28T11:00:00Z'), job(6, 'ready', '2026-12-28T11:00:00Z'),
  ];
  assert.deepEqual(sortJobs(jobs, now).map((j) => j.id), [6, 4, 3, 2, 1]);
  assert.equal(jobProgress(jobs[2], now), 0.5);
  assert.equal(jobProgress(jobs[1], now), 0.25);
  assert.equal(jobProgress(jobs[3], now), 1);
  assert.equal(isFinished(jobs[0], now), false);
});

test('progetti: uguali insieme, copie e originali separati', () => {
  const own = (quantity: number, runs: number, me = 0) => ({ type_id: 691, quantity, runs, material_efficiency: me, time_efficiency: 0 });
  const stacks = stackBlueprints([own(-2, 5), own(-2, 5), own(-2, 3), own(-1, -1, 10), own(4, -1)]);
  assert.deepEqual(stacks.map((s) => [s.copy, s.me, s.runs, s.count]), [[true, 0, 5, 2], [true, 0, 3, 1], [false, 10, undefined, 1], [false, 0, undefined, 4]]);
});
