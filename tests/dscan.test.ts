import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Archive } from '../src/lib/domain/archive.ts';
import { kindOf, ON_GRID_KM, parseDscan, readDistance, summarize } from '../src/lib/domain/dscan.ts';

const read = (file: string) => JSON.parse(readFileSync(new URL(`../public/data/${file}.json`, import.meta.url), 'utf8'));
const archive = new Archive();
archive.fill({ map: read('map'), market: read('market'), tree: read('tree'), fit: read('fit') });

test('D-Scan: distanze con i separatori di ogni lingua', () => {
  assert.equal(readDistance('1,234 km'), 1234);
  assert.equal(readDistance('1.234 km'), 1234, 'client tedesco o italiano');
  assert.equal(readDistance('1\u00a0234 km'), 1234, 'spazio delle migliaia');
  assert.equal(readDistance('12,5 km'), 12.5);
  assert.equal(readDistance('1.234,5 km'), 1234.5);
  assert.equal(readDistance('500 m'), 0.5);
  assert.equal(readDistance('2.1 AU'), 2.1 * 149_597_870.7);
  assert.equal(readDistance('2,1 AU'), 2.1 * 149_597_870.7);
  assert.equal(readDistance('lontano'), undefined);
});

test('D-Scan: righe con e senza id, il resto si scarta', () => {
  const rows = parseDscan('587\tBob\'s Rifter\tRifter\t1,200 km\r\nSabre\tSabre\t-\nriga a caso\n\n12235\tJita IV\tStargate (Caldari System)\t2.1 AU');
  assert.deepEqual(rows.map((r) => [r.typeId, r.type, r.km === undefined]), [[587, 'Rifter', false], [undefined, 'Sabre', true], [12235, 'Stargate (Caldari System)', false]]);
});

test('D-Scan: tipi riconosciuti dai dati del gioco', () => {
  const kind = (type: string) => archive.describe({ name: type, type }).kind;
  assert.equal(archive.describe({ name: 'x', type: 'Sabre' }).group, 'Interdictor');
  assert.equal(archive.describe({ name: 'x', type: 'Onyx' }).group, 'Heavy Interdiction Cruiser');
  assert.equal(kind('Mobile Large Warp Disruptor I'), 'bubble');
  assert.equal(kind('Warp Disrupt Probe'), 'bubble', 'bolla di un dictor');
  assert.equal(kind('Combat Scanner Probe I'), 'combatProbe');
  assert.equal(kind('Core Scanner Probe I'), 'probe');
  assert.equal(kind('Hobgoblin I'), 'drone');
  assert.equal(kind('Mobile Depot'), 'deployable');
  assert.equal(kind('Capsule'), 'ship');
  assert.equal(kind('Sun G5 (Yellow)'), 'other');
  assert.deepEqual(archive.marketPath(archive.typeId('Hobgoblin I')!).slice(0, 1), ['Drones']);
  assert.deepEqual(archive.marketPath(-1), []);
  assert.equal(kindOf('Qualcosa', undefined, []).kind, 'other');
});

test('D-Scan: riassunto con griglia, classi e avvisi in ordine di gravità', () => {
  const text = [
    '22456\tSabre\tSabre\t35 km',
    '22456\tSabre 2\tSabre\t9,000 km',
    '11182\tCheetah\tCheetah\t-',
    '587\tRifter\tRifter\t1,200 km',
    '1\tBolla\tMobile Large Warp Disruptor I\t15 km',
    '2\tSonda\tCombat Scanner Probe I\t3.5 AU',
    '3\tDrone\tHobgoblin I\t20 km',
    '4\tSole\tSun G5 (Yellow)\t5 AU',
  ].join('\n');
  const summary = summarize(parseDscan(text), archive.describe);
  assert.deepEqual(summary.ships, { onGrid: 2, offGrid: 2 });
  assert.equal(summary.classes[0].name, 'Interdictor');
  assert.deepEqual(summary.classes[0].types, [{ name: 'Sabre', count: 2 }]);
  assert.deepEqual([summary.classes[0].onGrid, summary.classes[0].offGrid], [1, 1], `oltre ${ON_GRID_KM} km è lontano`);
  assert.deepEqual(summary.alerts.map((a) => a.kind), ['bubble', 'warpStopper', 'combatProbes', 'cloaky']);
  assert.deepEqual(summary.deployables, [{ name: 'Mobile Large Warp Disruptor I', onGrid: 1, offGrid: 0 }]);
  assert.deepEqual([summary.probes, summary.drones, summary.others], [1, 1, 1]);
  assert.deepEqual(summarize([], archive.describe).alerts, []);
});
