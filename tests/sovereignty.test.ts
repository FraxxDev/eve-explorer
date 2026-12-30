import assert from 'node:assert/strict';
import { test } from 'node:test';
import { allianceColor, holdings } from '../src/lib/domain/sovereignty.ts';

test('sovranità: lo stesso colore per la stessa alleanza, colori diversi per alleanze diverse', () => {
  assert.equal(allianceColor(99_003_581), allianceColor(99_003_581));
  assert.match(allianceColor(1_354_830_081), /^hsl\(\d{1,3} \d+% \d+%\)$/);
  const ids = [1_354_830_081, 99_003_581, 99_003_582, 498_125_261, 99_010_079, 1_900_696_668, 386_292_982, 99_009_163];
  assert.equal(new Set(ids.map(allianceColor)).size, ids.length);
});

test('sovranità: id vicini non hanno tinte quasi uguali', () => {
  const hue = (id: number) => Number(/^hsl\((\d+)/.exec(allianceColor(id))![1]);
  const gap = Math.abs(hue(99_003_581) - hue(99_003_582));
  assert.ok(Math.min(gap, 360 - gap) > 10);
});

test('sovranità: alleanze ordinate per sistemi, a pari sistemi per id', () => {
  const owners = { 1: 50, 2: 50, 3: 50, 4: 7, 5: 9, 6: 9, 7: 7 };
  assert.deepEqual(holdings(owners), [
    { alliance: 50, systems: 3 },
    { alliance: 7, systems: 2 },
    { alliance: 9, systems: 2 },
  ]);
  assert.deepEqual(holdings({}), []);
});
