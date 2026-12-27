import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { StarGraph } from '../src/lib/domain/graph.ts';
import { planTours, stormCost } from '../src/lib/domain/planner.ts';
import { assess, type RiskInput } from '../src/lib/domain/risk.ts';
import { electricAreas, readStorms, stormAge, stormAreas, type Storm } from '../src/lib/domain/storms.ts';

const graph = new StarGraph(JSON.parse(readFileSync(new URL('../public/data/map.json', import.meta.url), 'utf8')));
const at = (name: string) => graph.find(name)!;
const NOW = Date.parse('2026-12-27T22:00:00Z');
const HOUR = 3_600_000;
const row = (over = {}) => ({
  id: '1', created_at: '2026-12-27T12:00:00.000Z', observation_type: 'electric_b', observation_category: 'storm',
  display_name: 'Electric Storm', hours_in_system: 10, system_id: at('07-SLO').id, system_name: '07-SLO', region_name: 'Wicked Creek', ...over,
});
const storm = (name: string, kind: Storm['kind'] = 'electric'): Storm => ({ kind, systemId: at(name).id, since: NOW });
const hops = (from: number) => graph.explore(from).hops;

test('tempeste: legge le segnalazioni e scarta ciò che non serve', () => {
  assert.deepEqual(readStorms([row()], NOW), [{ kind: 'electric', systemId: at('07-SLO').id, since: NOW - 10 * HOUR }]);
  assert.equal(readStorms([row({ observation_type: 'gamma_a', display_name: 'Gamma Ray Storm' })], NOW)[0].kind, 'gamma');
  assert.equal(readStorms([row({ observation_type: 'novelty_a', display_name: 'Novelty Storm' })], NOW)[0].kind, 'unknown');
  assert.equal(readStorms([row({ created_at: undefined, hours_in_system: 5 })], NOW)[0].since, NOW - 5 * HOUR, 'senza data valgono le ore');
  assert.equal(readStorms([row({ created_at: '2027-01-01T00:00:00Z' })], NOW)[0].since, NOW, 'mai nel futuro');
  assert.deepEqual(readStorms([row({ observation_category: 'other' }), row({ system_id: null }), null], NOW), []);
  assert.deepEqual(readStorms({ error: 'x' }, NOW), []);
  assert.deepEqual(readStorms([row({ hours_in_system: 20, created_at: '' }), row()], NOW).map((s) => s.since), [NOW - 10 * HOUR], 'doppioni: vale la più recente');
});

test('tempeste: forte fino a 1 salto, debole a 2 e 3, poi niente', () => {
  const center = at('07-SLO').index;
  const areas = stormAreas(graph, [storm('07-SLO')]);
  const far = hops(center);
  for (const { index, name } of graph.systems) {
    const [effect] = areas.get(index) ?? [];
    if (far[index] < 0 || far[index] > 3) assert.equal(effect, undefined, name);
    else assert.deepEqual([effect.distance, effect.strength], [far[index], far[index] <= 1 ? 'core' : 'periphery'], name);
  }
  assert.equal(stormAreas(graph, [{ kind: 'gamma', systemId: 1, since: NOW }]).size, 0, 'sistema sconosciuto');
});

test('tempeste sovrapposte: tipi diversi insieme, dello stesso tipo la più vicina', () => {
  const center = at('07-SLO').index;
  const next = graph.systems[graph.neighbours[center][0]];
  const mixed = stormAreas(graph, [storm(next.name, 'gamma'), storm('07-SLO')]).get(center)!;
  assert.deepEqual(mixed.map((e) => [e.kind, e.distance]), [['electric', 0], ['gamma', 1]]);
  for (const list of [[storm(next.name), storm('07-SLO')], [storm('07-SLO'), storm(next.name)]]) {
    const same = stormAreas(graph, list).get(center)!;
    assert.deepEqual(same.map((e) => [e.distance, e.center]), [[0, center]]);
  }
  const electric = electricAreas(stormAreas(graph, [storm(next.name, 'gamma'), storm('07-SLO')]));
  assert.equal(electric.get(center), 'core');
  assert.equal(electricAreas(stormAreas(graph, [storm('07-SLO', 'plasma')])).size, 0);
});

test('tempeste: dopo un giorno possono essersi spostate, dopo due è probabile', () => {
  assert.equal(stormAge(NOW - 10 * HOUR, NOW), 'fresh');
  assert.equal(stormAge(NOW - 30 * HOUR, NOW), 'moving');
  assert.equal(stormAge(NOW - 50 * HOUR, NOW), 'late');
});

test('rischio: la tempesta elettrica è un avviso, non toglie punti', () => {
  const calm: RiskInput = { band: 'null', activity: { jumps: 0, shipKills: 0, podKills: 0, npcKills: 0 }, kills: [], killsLoaded: true, gates: 3, playerSov: false, incursion: false, now: NOW };
  const risk = assess({ ...calm, noCloak: true });
  assert.equal(risk.score, 100);
  assert.ok(risk.reasons.some((r) => r.points === 0 && r.text.includes('cloak')));
  assert.ok(!assess(calm).reasons.some((r) => r.text.includes('cloak')));
});

test('giri: tempesta elettrica evitata, ignorata o cercata', () => {
  const options = { start: at('Jita').index, maxJumps: 25, stops: 5, minScore: 60, avoid: new Set<number>(), wormholes: [], returnTrip: true };
  const plain = planTours(graph, () => 90, options);
  const areaOf = (center: number) => electricAreas(stormAreas(graph, [{ kind: 'electric', systemId: graph.systems[center].id, since: NOW }]));

  const onTheWay = areaOf(plain[0].entry);
  assert.deepEqual(planTours(graph, () => 90, { ...options, storms: { mode: 'ignore', electric: onTheWay } }), plain);
  const away = planTours(graph, () => 90, { ...options, storms: { mode: 'avoid', electric: onTheWay } });
  assert.ok(away.length > 0 && away.every((t) => t.stops.every((i) => !onTheWay.has(i))));

  // Anche se è molto più lontana dei giri vicini a Jita.
  const distance = hops(options.start);
  const used = new Set(plain.flatMap((t) => t.stops));
  const target = graph.systems.find((s) => s.band === 'null' && s.pirate && distance[s.index] > 20 && distance[s.index] <= 23 && [...areaOf(s.index).keys()].every((i) => !used.has(i)))!;
  const elsewhere = areaOf(target.index);
  const [sought] = planTours(graph, () => 90, { ...options, storms: { mode: 'seek', electric: elsewhere } });
  assert.ok(sought.stops.some((i) => elsewhere.get(i) === 'core'), 'cercandola, il primo giro ci entra');
  assert.ok(sought.travelJumps <= options.maxJumps, 'la distanza massima vale comunque');
  assert.equal(planTours(graph, () => 50, { ...options, storms: { mode: 'seek', electric: elsewhere } }).length, 0, 'la sicurezza minima vale comunque');
});

test('rotte: da una tempesta elettrica si può sempre uscire, e pesa solo se la si evita', () => {
  const electric = electricAreas(stormAreas(graph, [storm('07-SLO')]));
  const storms = { mode: 'avoid' as const, electric };
  const center = at('07-SLO').index;
  const out = graph.path(center, at('Jita').index, { costOf: (i) => 1 + stormCost(storms, i) });
  assert.ok(out.length > 1 && electric.has(out[1]));
  assert.equal(stormCost({ ...storms, mode: 'seek' }, center), 0);
  assert.equal(stormCost({ ...storms, mode: 'ignore' }, center), 0);
  assert.equal(stormCost(undefined, center), 0);
});
