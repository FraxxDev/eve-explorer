import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { bandOf, displaySecurity, StarGraph } from '../src/lib/domain/graph.ts';
import { acceptsAt, isLowball, parseCargo, salesTax, sellInto, type Order } from '../src/lib/domain/market.ts';
import { planTours } from '../src/lib/domain/planner.ts';
import { assess, isCamped, type Kill, type RiskInput } from '../src/lib/domain/risk.ts';
import { classifySite, parseSignatures } from '../src/lib/domain/sites.ts';

const graph = new StarGraph(JSON.parse(readFileSync(new URL('../public/data/map.json', import.meta.url), 'utf8')));
const at = (name: string) => graph.find(name)!.index;
const NOW = 1_800_000_000_000;
const kill = (over: Partial<Kill> = {}): Kill => ({ id: 1, time: NOW - 60_000, systemId: 1, victimShip: 587, attackers: 3, locationId: 50000001, value: 1, npc: false, ...over });
const calm: RiskInput = { band: 'null', activity: { jumps: 0, shipKills: 0, podKills: 0, npcKills: 0 }, kills: [], killsLoaded: true, gates: 3, playerSov: false, incursion: false, now: NOW };

test('sicurezza arrotondata come nel gioco', () => {
  assert.equal(displaySecurity(0.02), 0.1);
  assert.equal(bandOf(0.45), 'high');
  assert.equal(bandOf(0.44), 'low');
  assert.equal(bandOf(-0.3), 'null');
});

test('percorsi: Jita-Perimeter adiacenti, esclusioni rispettate', () => {
  assert.equal(graph.path(at('Jita'), at('Perimeter')).length, 2);
  const free = graph.path(at('Jita'), at('Amarr'));
  assert.ok(free.length > 5);
  const blocked = free[3];
  const detour = graph.path(at('Jita'), at('Amarr'), { costOf: (i) => (i === blocked ? Infinity : 1) });
  assert.ok(!detour.includes(blocked) && detour.length >= free.length);
});

test('i wormhole accorciano la rotta', () => {
  const from = at('Jita');
  const to = graph.systems.find((s) => s.region === 'Stain')!.index;
  const normal = graph.path(from, to).length;
  const thera = at('Thera');
  const hole = (a: number, b: number) => ({ from: a, to: b, signature: '', hoursLeft: 5, maxShip: '' });
  assert.equal(graph.path(from, to, { wormholes: [hole(from, thera), hole(thera, to)] }).length, 3);
  assert.ok(normal > 3);
});

test('rischio: calmo, kill recenti, camp e piloti manuali', () => {
  assert.equal(assess(calm).score, 100);
  const hot = assess({ ...calm, kills: [kill(), kill({ id: 2 })] });
  assert.ok(hot.campSuspected && hot.level === 'danger');
  assert.ok(assess({ ...calm, band: 'high', kills: [kill(), kill({ id: 2 })] }).score > hot.score);
  assert.equal(isCamped([kill({ npc: true }), kill({ npc: true })], NOW), false);
  assert.ok(assess({ ...calm, pilots: 3 }).score < 70);
  assert.ok(assess({ ...calm, kills: [kill({ time: NOW - 20 * 3_600_000 })] }).score > 95);
});

test('il pianificatore rispetta limiti ed esclusioni', () => {
  const options = { start: at('Jita'), maxJumps: 25, stops: 6, minScore: 60, avoid: new Set<number>(), wormholes: [] };
  const tours = planTours(graph, () => 90, options);
  assert.equal(tours.length, 3);
  for (const t of tours) {
    assert.ok(t.travelJumps <= 25);
    assert.equal(t.path[0], options.start);
    assert.equal(new Set(t.stops).size, t.stops.length);
    assert.ok(t.stops.every((i) => graph.systems[i].band === 'null' && t.path.includes(i)));
    for (let i = 1; i < t.path.length; i++) assert.ok(graph.neighbours[t.path[i - 1]].includes(t.path[i]));
  }
  const avoid = new Set([tours[0].entry]);
  assert.ok(planTours(graph, () => 90, { ...options, avoid }).every((t) => !t.path.includes(tours[0].entry)));
  assert.equal(planTours(graph, () => 10, options).length, 0);
});

test('mercato: profondità, raggio, tasse, trappole', () => {
  const order = (o: Partial<Order>): Order => ({ price: 10, volume: 5, minVolume: 1, station: 1, systemId: 1, range: 'station', ...o });
  assert.deepEqual(sellInto([order({ price: 8 }), order({})], 7), { total: 66, sold: 7, best: 10 });
  assert.equal(sellInto([order({ minVolume: 10, volume: 50 })], 3).sold, 0);
  assert.equal(acceptsAt(order({ range: '5', station: 9, systemId: 9 }), 1, 1, () => 5), true);
  assert.equal(acceptsAt(order({ range: '5', station: 9, systemId: 9 }), 1, 1, () => 6), false);
  assert.ok(Math.abs(salesTax(5) - 0.03375) < 1e-9);
  assert.ok(isLowball(564_000, 428_000_000));
});

test('cargo incollato dal gioco', () => {
  const ids: Record<string, number> = { 'Logic Circuit': 1, 'Heron': 2, 'Zero Point Condensate': 3 };
  const { lines, unknown } = parseCargo('Logic Circuit\t1.234\tSalvage\nHeron\nZero Point Condensate x 10\nLogic Circuit\t6\nBoh\t3', (n) => ids[n]);
  assert.deepEqual(lines.map((l) => [l.typeId, l.quantity]), [[1, 1240], [2, 1], [3, 10]]);
  assert.deepEqual(unknown, ['Boh']);
});

test('siti riconosciuti dal nome', () => {
  assert.equal(classifySite('Ruined Sansha Crystal Quarry').verdict, 'go');
  assert.equal(classifySite('Central Guristas Survey Site').verdict, 'go');
  assert.equal(classifySite('Superior Sleeper Cache').verdict, 'avoid');
  assert.equal(classifySite('Standard Covert Research Facility').verdict, 'avoid');
  assert.equal(classifySite('Forgotten Perimeter Coronation Platform').verdict, 'avoid');
  assert.equal(classifySite('Detected Ruined Angel Monument Site').verdict, 'care');
  assert.equal(classifySite('Sansha Hideaway').verdict, 'unknown');
  const [sig] = parseSignatures('ABC-123\tCosmic Signature\tRelic Site\tRuined Sansha Monument Site\t100,0%\t5 AU');
  assert.equal(sig.id, 'ABC-123');
  assert.equal(sig.info?.verdict, 'go');
});
