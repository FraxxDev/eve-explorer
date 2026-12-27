import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { SkillData } from '../src/lib/data/types.ts';
import { applyQueue, arrange, BASE_ATTRIBUTES, canSwap, guessAlpha, needsOf, pace, pointsFor, pointsLeft, stepsFor, swap, timed, without, type Known, type Queued } from '../src/lib/domain/skills.ts';

/** 1 di base; 2 chiede 1 al III; 3 chiede 2 al I e 1 al II. L'oggetto 100 chiede 3 al II. */
const data: SkillData = {
  build: 1, groups: ['Prova'],
  skills: { 1: [1, 165, 166, 0], 2: [3, 167, 168, 0], 3: [2, 164, 166, 0] },
  needs: { 2: [[1, 3]], 3: [[2, 1], [1, 2]], 100: [[3, 2]], 101: [[3, 1], [1, 4]] },
};
const names = (steps: { skill: number; level: number }[]) => steps.map((s) => `${s.skill}:${s.level}`).join(' ');

test('punti per livello come nel gioco', () => {
  assert.deepEqual([1, 2, 3, 4, 5].map((l) => pointsFor(1, l)), [250, 1415, 8000, 45255, 256000]);
  assert.equal(pointsFor(5, 5), 1_280_000);
  assert.equal(pointsFor(3, 0), 0);
});

test('velocità: attributo principale più metà del secondario, la metà da Alpha', () => {
  assert.equal(pace(data, 1, BASE_ATTRIBUTES, false), 30);
  assert.equal(pace(data, 1, BASE_ATTRIBUTES, true), 15);
  assert.equal(pace(data, 3, BASE_ATTRIBUTES, false), 29);
});

test('i prerequisiti vengono prima e una volta sola', () => {
  assert.equal(names(stepsFor(data, needsOf(data, [100]), {})), '1:1 1:2 1:3 2:1 3:1 3:2');
  assert.equal(names(stepsFor(data, needsOf(data, [100, 101]), { 1: { level: 3, points: 8000 } })), '2:1 3:1 3:2 1:4');
  assert.deepEqual(stepsFor(data, [[1, 3]], { 1: { level: 3, points: 8000 } }), []);
});

test('i punti già presi accorciano solo il livello in corso', () => {
  const known: Known = { 1: { level: 1, points: 1000 } };
  assert.equal(pointsLeft(data, known, { skill: 1, level: 2 }), 415);
  assert.equal(pointsLeft(data, known, { skill: 1, level: 3 }), 8000 - 1415);
  const [a, b] = timed(data, stepsFor(data, [[1, 3]], known), known, BASE_ATTRIBUTES, false, { 1: 2 });
  assert.equal(a.time, (415 / 30) * 60_000);
  assert.equal(b.end, a.time + b.time);
  assert.deepEqual([a.omega, b.omega], [false, true]);
});

test('la coda finita dopo l\'ultimo login conta, quella in corso solo in parte', () => {
  const queue: Queued[] = [
    { skill: 1, level: 2, start: 0, finish: 100, from: 250, levelStart: 250, levelEnd: 1415 },
    { skill: 1, level: 3, start: 100, finish: 200, from: 1415, levelStart: 1415, levelEnd: 8000 },
    { skill: 2, level: 1, start: 200, finish: 300, from: 0, levelStart: 0, levelEnd: 750 },
  ];
  const known = applyQueue({ 1: { level: 1, points: 250 } }, queue, 150);
  assert.equal(known[1].level, 2);
  assert.equal(known[1].points, 1415 + (8000 - 1415) / 2);
  assert.equal(known[2], undefined);
  assert.deepEqual(applyQueue({}, [{ skill: 1, level: 1 }], 1e12), {}, 'coda in pausa');
});

test('Alpha o Omega dalla velocità della coda', () => {
  const at = (perMinute: number): Queued[] => [{ skill: 1, level: 1, start: 0, finish: (250 / perMinute) * 60_000, from: 0, levelEnd: 250 }];
  assert.equal(guessAlpha(data, at(30), BASE_ATTRIBUTES, false), false);
  assert.equal(guessAlpha(data, at(15), BASE_ATTRIBUTES, false), true);
  assert.equal(guessAlpha(data, [], BASE_ATTRIBUTES, false), undefined);
  assert.equal(guessAlpha(data, [], BASE_ATTRIBUTES, true), true);
});

test('il piano resta allenabile spostando e togliendo', () => {
  const steps = arrange(data, [{ skill: 3, level: 1 }, { skill: 1, level: 4 }], {});
  assert.equal(names(steps), '1:1 1:2 1:3 2:1 3:1 1:4');
  assert.equal(canSwap(data, steps, 0), false);
  assert.equal(canSwap(data, steps, 2), false, '2 chiede 1 al III');
  assert.equal(canSwap(data, steps, 3), false, '3 chiede 2');
  assert.equal(names(swap(data, steps, 4)), '1:1 1:2 1:3 2:1 1:4 3:1');
  assert.equal(names(without(data, steps, 3)), '1:1 1:2 1:3 1:4');
  assert.equal(names(without(data, steps, 5)), '1:1 1:2 1:3 2:1 3:1');
  assert.equal(names(arrange(data, steps, { 1: { level: 3, points: 8000 } })), '2:1 3:1 1:4', 'ciò che è già allenato sparisce');
});

test('dati veri: ogni requisito esiste e il Helios si raggiunge da zero', () => {
  const real: SkillData = JSON.parse(readFileSync(new URL('../public/data/training.json', import.meta.url), 'utf8'));
  for (const [type, needs] of Object.entries(real.needs)) {
    for (const [skill, level] of needs) assert.ok(real.skills[skill] && level >= 1 && level <= 5, `${type} chiede ${skill}`);
  }
  assert.ok(Object.values(real.skills).every(([rank, a, b]) => rank > 0 && a >= 164 && a <= 168 && b >= 164 && b <= 168));
  const steps = stepsFor(real, needsOf(real, [11172]), {});
  const seen = new Map<number, number>();
  for (const { skill, level } of steps) {
    assert.equal(level, (seen.get(skill) ?? 0) + 1);
    if (level === 1) for (const [need, min] of real.needs[skill] ?? []) assert.ok((seen.get(need) ?? 0) >= min);
    seen.set(skill, level);
  }
  assert.equal(seen.get(12093), 1, 'Covert Ops I');
  assert.equal(seen.get(3328), 5, 'Gallente Frigate V');
});
