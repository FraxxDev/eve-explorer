import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { StarGraph } from '../src/lib/domain/graph.ts';
import { planTours } from '../src/lib/domain/planner.ts';
import { isBelow, roadCost, waysBetween, worthSwitching, type RoadRules } from '../src/lib/domain/roads.ts';

const graph = new StarGraph(JSON.parse(readFileSync(new URL('../public/data/map.json', import.meta.url), 'utf8')));
const at = (name: string) => graph.find(name)!.index;
const band = (i: number) => graph.systems[i].band;
const outside = (path: number[]) => path.filter((i) => band(i) !== 'high');
const SAFE: RoadRules = { style: 'safe', minScore: 0, cargo: false };
const CARGO: RoadRules = { ...SAFE, cargo: true };
const valid = (path: number[]) => path.every((s, i) => !i || graph.neighbours[path[i - 1]].includes(s));

test('con un carico si accettano più salti per aggirare un pericolo', () => {
  const [from, to] = [at('PDE-U3'), at('Jita')];
  const score = (i: number) => (i === at('Sakht') ? 1 : band(i) === 'high' ? 100 : 72);
  const [empty, cargo] = [SAFE, CARGO].map((rules) => waysBetween(graph, from, rules, score).path(to));
  assert.ok(!cargo.includes(at('Sakht')) && outside(cargo).length <= outside(empty).length);
  for (const b of ['low', 'null'] as const) assert.ok(roadCost(CARGO, 1, b) > 3 * roadCost(SAFE, 1, b));
  assert.equal(roadCost({ ...CARGO, style: 'fast' }, 1, 'low'), roadCost({ ...SAFE, style: 'fast' }, 1, 'low'));
});

test('sicurezza minima: si resta sopra se si può, altrimenti vale la strada più prudente', () => {
  const [from, to] = [at('Jita'), at('PDE-U3')];
  const rules = { ...SAFE, minScore: 70 };
  const plain = waysBetween(graph, from, SAFE, () => 90).path(to);
  const weak = outside(plain)[2];
  const score = (i: number) => (i === weak ? 69 : 90);
  const above = waysBetween(graph, from, rules, score);
  assert.ok(waysBetween(graph, from, SAFE, () => 90).path(to).includes(weak));
  assert.ok(!above.path(to).includes(weak) && valid(above.path(to)));
  assert.equal(above.hops(to), above.path(to).length - 1);
  // Nessuna strada possibile sopra la soglia: la più prudente, anche a stiva vuota.
  const poor = (i: number) => 20 + (i % 40);
  assert.deepEqual(waysBetween(graph, from, rules, poor).path(to), waysBetween(graph, from, CARGO, poor).path(to));
  assert.equal(isBelow(70, 10, 'high'), false);
});

test('un sistema mortale si evita sempre se c\'è un\'altra strada, anche quando la soglia non si può rispettare', () => {
  const [from, to] = [at('PDE-U3'), at('Jita')];
  // Fuori dall'highsec è tutto sotto la soglia: evitare Sakht costa più di quanto valga nel solo confronto dei costi.
  const score = (i: number) => (i === at('Sakht') ? 1 : band(i) === 'high' ? 100 : 45);
  for (const rules of [{ ...CARGO, minScore: 70 }, { ...SAFE, minScore: 70 }, SAFE, { ...CARGO, style: 'high' as const }]) {
    const path = waysBetween(graph, from, rules, score).path(to);
    assert.ok(valid(path) && path.at(-1) === to && !path.includes(at('Sakht')));
  }
  // Se è l'unica strada ci si passa.
  const [gate] = graph.neighbours[from].length === 1 ? graph.neighbours[from] : [at('FM-JK5')];
  assert.ok(waysBetween(graph, from, CARGO, (i) => (i === gate ? 1 : 90)).path(to).includes(gate));
});

test('sicurezza minima: la meta scelta si raggiunge anche se è sotto, senza rinunciare alla soglia sul resto', () => {
  const [from, to] = [at('Jita'), at('PDE-U3')];
  const clear = waysBetween(graph, from, SAFE, () => 90).path(to);
  const weak = outside(clear)[2];
  const score = (i: number) => (i === weak ? 60 : i === to ? 5 : 90);
  for (const inbound of [false, true]) {
    const ways = waysBetween(graph, from, { ...SAFE, minScore: 70 }, score, { inbound });
    const path = ways.path(to);
    assert.deepEqual([path[0], path.at(-1)], inbound ? [to, from] : [from, to]);
    assert.ok(valid(path) && !path.includes(weak));
    assert.equal(ways.hops(to), path.length - 1);
    assert.ok(Number.isFinite(ways.cost(to)));
  }
  assert.deepEqual(waysBetween(graph, from, { ...SAFE, minScore: 70 }, score, { avoid: new Set([to]) }).path(to), []);
});

test('solo highsec: non se ne esce mai, e chi parte da fuori ci entra una volta sola', () => {
  const rules: RoadRules = { style: 'high', minScore: 70, cargo: true };
  const jita = waysBetween(graph, at('Jita'), rules, () => 90);
  assert.equal(outside(jita.path(at('Amarr'))).length, 0);
  assert.deepEqual([jita.path(at('PDE-U3')), jita.hops(at('PDE-U3')), jita.cost(at('PDE-U3'))], [[], -1, Infinity]);
  const back = waysBetween(graph, at('PDE-U3'), rules, () => 90).path(at('Jita'));
  const entry = back.findIndex((i) => band(i) === 'high');
  assert.ok(valid(back) && entry > 0 && back.slice(entry).every((i) => band(i) === 'high'));
  assert.deepEqual(waysBetween(graph, at('Jita'), rules, () => 90, { inbound: true }).path(at('PDE-U3')).length, back.length);
});

test('giri: strada e tappe sopra la soglia, ritorno con le sue regole', () => {
  const score = (i: number) => (i % 7 ? 90 : 60);
  const options = { start: at('Jita'), maxJumps: 35, stops: 4, minScore: 70, avoid: new Set<number>(), wormholes: [], returnTrip: true };
  const roads = { ...SAFE, minScore: 70 };
  const tours = planTours(graph, score, { ...options, roads, homeRoads: { ...CARGO, minScore: 70 } });
  assert.ok(tours.length > 0);
  for (const tour of tours) {
    assert.ok(tour.stops.every((i) => score(i) >= 70));
    const quiet = waysBetween(graph, options.start, roads, score).path(tour.entry);
    assert.deepEqual(tour.path.slice(0, quiet.length), quiet);
    assert.deepEqual(tour.path.slice(-1 - tour.returnJumps).length, waysBetween(graph, tour.stops.at(-1)!, { ...CARGO, minScore: 70 }, score).path(options.start).length);
  }
  assert.equal(planTours(graph, score, { ...options, roads: { ...SAFE, style: 'high' } }).length, 0);
});

test('giri: se la soglia sulla strada lascia pochi giri, si cerca anche senza', () => {
  // Attorno alla partenza c'è un anello sotto la soglia: le tappe restano buone, la strada no.
  const start = at('Jita');
  const score = (i: number) => (band(i) === 'low' ? 75 : 90);
  const options = { start, maxJumps: 25, stops: 4, minScore: 80, avoid: new Set<number>(), wormholes: [] };
  const [strict, free] = [80, 0].map((minScore) => planTours(graph, score, { ...options, roads: { ...SAFE, minScore } }));
  assert.ok(strict.length >= free.length && strict.length > 0);
  assert.ok(strict.every((t) => t.travelJumps <= 25 && t.stops.every((i) => score(i) >= 80)));
});

test('si cambia strada solo per un guadagno chiaro, o per tornare sopra la soglia', () => {
  const state = (cost: number, below = 0, deadly = 0) => ({ cost, below, deadly });
  assert.ok(worthSwitching(state(100), state(70)) && !worthSwitching(state(100), state(95)));
  assert.ok(worthSwitching(state(600), state(550)) && !worthSwitching(state(600), state(570)));
  assert.ok(worthSwitching(state(100, 1), state(110)));
  assert.ok(!worthSwitching(state(600), state(100, 1)));
  assert.ok(worthSwitching(state(650, 5, 1), state(730, 8)) && !worthSwitching(state(730, 8), state(500, 5, 1)));
});
