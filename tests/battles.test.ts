import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FIGHT_KILLS, FIGHT_WEIGHT, fightsIn, fightsNear, fightWeights, relatedUrl } from '../src/lib/domain/battles.ts';
import { assess, killHeat, type Kill, type RiskInput } from '../src/lib/domain/risk.ts';

const NOW = Date.UTC(2026, 11, 30, 18, 0);
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const GATE = 50000001;
const QUIET = { jumps: 0, shipKills: 0, podKills: 0, npcKills: 0 };
const calm: RiskInput = { band: 'null', activity: QUIET, kills: [], killsLoaded: true, gates: 3, playerSov: false, incursion: false, now: NOW };

/** `n` kill una al minuto, l'ultima `endsAgo` fa. */
const burst = (n: number, endsAgo: number, over: Partial<Kill> = {}, firstId = 1): Kill[] =>
  Array.from({ length: n }, (_, i) => ({
    id: firstId + i, time: NOW - endsAgo - (n - 1 - i) * MINUTE, systemId: 30002023, victimShip: i % 3 ? 29990 : 670,
    attackers: 15, locationId: GATE, value: 1e8, npc: false, victimAlliance: i % 2 ? 1 : 2, alliances: [3, 4], ...over,
  }));

test('molte kill di fila sono uno scontro; poche o distanziate no', () => {
  assert.deepEqual(fightsIn(burst(FIGHT_KILLS - 1, HOUR), NOW), []);
  const spread = burst(30, HOUR).map((k, i) => ({ ...k, time: NOW - i * 30 * MINUTE }));
  assert.deepEqual(fightsIn(spread, NOW), [], 'pause di mezz\'ora: kill sparse');
  const [fight] = fightsIn(burst(40, 3 * HOUR), NOW);
  assert.equal(fight.kills, 40);
  assert.ok(fight.fleet, '15 attaccanti per kill: battaglia di flotta');
  assert.ok(!fight.ongoing);
  assert.equal(fight.place, GATE);
  assert.equal(fight.ships[0].id, 29990, 'le capsule non contano tra le navi perse');
  assert.deepEqual(fight.losers.map((s) => s.id), [1, 2]);
  assert.equal(fight.winners[0].count, 40);
  assert.ok(!fightsIn(burst(40, HOUR, { attackers: 2 }), NOW)[0].fleet, 'pochi attaccanti: strage, non battaglia');
  assert.ok(fightsIn(burst(40, 5 * MINUTE), NOW)[0].ongoing);
});

test('gli scontri si separano e il più recente viene prima', () => {
  const fights = fightsIn([...burst(25, 10 * HOUR), ...burst(30, 2 * HOUR, {}, 100)], NOW);
  assert.deepEqual(fights.map((f) => f.kills), [30, 25]);
});

test('le kill di uno scontro finito valgono in tutto FIGHT_WEIGHT kill', () => {
  const fights = fightsIn(burst(400, 5 * HOUR), NOW);
  const weights = fightWeights(fights);
  const total = [...weights.values()].reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(total - FIGHT_WEIGHT) < 1e-9);
  assert.equal(fightWeights(fightsIn(burst(400, 5 * MINUTE), NOW)).size, 0, 'uno scontro in corso pesa per intero');
});

test('una battaglia finita pesa sul sistema e sui vicini come poche kill, non come centinaia', () => {
  const battle = burst(120, 19 * HOUR);
  const few = burst(FIGHT_WEIGHT, 19 * HOUR).map((k, i) => ({ ...k, time: NOW - 19 * HOUR - i * 40 * MINUTE }));
  const after = assess({ ...calm, kills: battle });
  const scattered = assess({ ...calm, kills: few });
  assert.ok(Math.abs(after.score - scattered.score) <= 3, `${after.score} contro ${scattered.score}`);
  assert.ok(after.reasons.some((r) => r.text.includes('120') && r.points < 0), 'il motivo dice che c\'è stata una battaglia');
  assert.equal(after.fight?.kills, 120);
  const unweighted = 0.3 * battle.reduce((sum, k) => sum + Math.exp(-(NOW - k.time) / (8 * HOUR)), 0);
  assert.ok(killHeat(battle, QUIET, NOW).heat * 5 < unweighted, 'sui vicini pesa molto meno di altrettante kill sparse');
});

test('uno scontro in corso si dice nel primo motivo', () => {
  const risk = assess({ ...calm, kills: burst(50, 2 * MINUTE) });
  assert.ok(risk.reasons[0].text.includes('50'));
  assert.ok(risk.fight?.ongoing);
  assert.ok(risk.score < 25);
});

test('scontri in corso sulla rotta o a pochi salti, dal più vicino', () => {
  // 0-1-2-3-4 in fila, 5 attaccato a 4
  const neighbours = [[1], [0, 2], [1, 3], [2, 4], [3, 5], [4]];
  const [fight] = fightsIn(burst(30, MINUTE), NOW);
  const fights = new Map([[2, fight], [5, fight]]);
  assert.deepEqual(fightsNear([0], fights, neighbours).map((f) => [f.system, f.distance]), [[2, 2]]);
  assert.deepEqual(fightsNear([0, 1, 2], fights, neighbours).map((f) => [f.system, f.distance]), [[2, 0]]);
  assert.deepEqual(fightsNear([3], fights, neighbours).map((f) => [f.system, f.distance]), [[2, 1], [5, 2]]);
  assert.deepEqual(fightsNear([], fights, neighbours), []);
});

test('il collegamento a zKillboard porta all\'ora d\'inizio, in UTC', () => {
  const [fight] = fightsIn(burst(30, 0), NOW);
  assert.equal(relatedUrl(fight), 'https://zkillboard.com/related/30002023/202612301700/');
});
