import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buyback, cargoValue, fillAverage, splitFor, splitOf, WIDE_GAP } from '../src/lib/domain/appraisal.ts';

test('lo split è la media tra buy e sell, con il divario rispetto al sell', () => {
  const s = splitOf(90, 110)!;
  assert.equal(s.split, 100);
  assert.ok(Math.abs(s.gap - 20 / 110) < 1e-9);
  assert.equal(s.wide, false);
  assert.equal(splitOf(10, 50)!.wide, true);
  assert.ok(splitOf(70, 100)!.gap > WIDE_GAP);
});

test('senza uno dei due prezzi non c\'è split; un buy sopra il sell dà divario zero', () => {
  assert.equal(splitOf(undefined, 100), undefined);
  assert.equal(splitOf(90, 0), undefined);
  assert.equal(splitOf(105, 100)!.gap, 0);
});

test('la media consuma gli ordini uno dopo l\'altro', () => {
  const levels = [{ price: 100, volume: 10 }, { price: 80, volume: 10 }];
  assert.deepEqual(fillAverage(levels, 5), { average: 100, filled: 5 });
  assert.deepEqual(fillAverage(levels, 20), { average: 90, filled: 20 });
  assert.deepEqual(fillAverage(levels, 30), { average: 90, filled: 20 });
  assert.equal(fillAverage([], 5), undefined);
  assert.equal(fillAverage(levels, 0), undefined);
});

test('lo split per una quantità usa le medie vere e segnala ordini che non bastano', () => {
  const book = { buy: [{ price: 90, volume: 10 }, { price: 50, volume: 100 }], sell: [{ price: 110, volume: 100 }] };
  const few = splitFor(book, 10)!;
  assert.equal(few.split, 100);
  assert.equal(few.short, false);
  const many = splitFor(book, 20)!;
  assert.equal(many.buy, 70);
  assert.equal(many.split, 90);
  const all = splitFor(book, 200)!;
  assert.equal(all.short, true);
  assert.equal(all.buyFilled, 110);
  assert.equal(all.sellFilled, 100);
  assert.equal(splitFor({ buy: [], sell: book.sell }, 5), undefined);
});

test('il valore del carico somma per pezzo e lascia fuori chi non ha prezzo', () => {
  const value = cargoValue(
    [{ typeId: 1, quantity: 10 }, { typeId: 2, quantity: 2 }, { typeId: 3, quantity: 5 }],
    { 1: { buy: 90, sell: 110 }, 2: { buy: 10, sell: 50 }, 3: { buy: 0, sell: 40 } },
  );
  assert.equal(value.buy, 920);
  assert.equal(value.sell, 1200);
  assert.equal(value.split, 1060);
  assert.equal(value.unreliable, 1);
  assert.deepEqual(value.missing, [3]);
  assert.equal(buyback(value, 90), 828);
  assert.equal(buyback(value, -5), 0);
});
