import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assess, campCause, gearAt, gearOf, isCamped, type Kill, type RiskInput } from '../src/lib/domain/risk.ts';

const NOW = 1_800_000_000_000;
const MINUTE = 60_000;
const GATE = 50000001;
const GROUPS: Record<number, string> = { 22456: 'Interdictor', 11995: 'Heavy Interdiction Cruiser', 3561: 'Smart Bomb', 587: 'Frigate', 2873: 'Projectile Weapon' };
const groupOf = (type: number) => GROUPS[type];
const kill = (over: Partial<Kill> = {}): Kill => ({ id: 1, time: NOW - 10 * MINUTE, systemId: 1, victimShip: 670, attackers: 5, locationId: GATE, value: 1, npc: false, ...over });
const calm: RiskInput = { band: 'null', activity: { jumps: 0, shipKills: 0, podKills: 0, npcKills: 0 }, kills: [], killsLoaded: true, gates: 3, playerSov: false, incursion: false, now: NOW };

test('riconosce dictor, HIC e smartbomb tra navi e armi degli attaccanti', () => {
  assert.deepEqual(gearOf([587, 2873], groupOf), []);
  assert.deepEqual(gearOf([22456, 587, 3561, 11995, 22456], groupOf), ['smartbomb', 'hic', 'dictor']);
  assert.deepEqual(gearOf([999], groupOf), [], 'un tipo sconosciuto non conta');
});

test('una sola kill con smartbomb a un gate basta per sospettare un camp', () => {
  assert.equal(campCause([kill()], NOW), undefined);
  assert.equal(campCause([kill({ gear: ['smartbomb'] })], NOW), 'smartbomb');
  assert.equal(campCause([kill(), kill({ id: 2 })], NOW), 'kills');
  assert.ok(!isCamped([kill({ gear: ['smartbomb'], time: NOW - 3 * 60 * MINUTE })], NOW), 'dopo due ore non vale più');
  assert.ok(!isCamped([kill({ gear: ['smartbomb'], locationId: 40000001 })], NOW), 'solo ai gate');
  const risk = assess({ ...calm, kills: [kill({ gear: ['smartbomb'] })] });
  assert.ok(risk.campSuspected);
  assert.ok(risk.reasons.some((r) => r.text.includes('smartbomb') && r.points < 0));
});

test('dictor e HIC sono un avviso senza punti, e solo in nullsec', () => {
  const plain = assess({ ...calm, kills: [kill()] });
  const bubbled = assess({ ...calm, kills: [kill({ gear: ['dictor'] })] });
  assert.equal(bubbled.score, plain.score, 'non annunciano altre kill: il punteggio non cambia');
  assert.ok(!bubbled.campSuspected);
  const warning = bubbled.reasons.find((r) => r.text.includes('dictor'));
  assert.ok(warning && warning.points === 0);
  assert.ok(!assess({ ...calm, band: 'low', kills: [kill({ gear: ['hic'] })] }).reasons.some((r) => r.text.includes('HIC')), 'in lowsec non ci sono bolle');
});

test('per ogni gate, gli strumenti usati da poco con l\'ultima ora', () => {
  const kills = [
    kill({ id: 1, gear: ['dictor'], time: NOW - 50 * MINUTE }),
    kill({ id: 2, gear: ['dictor', 'smartbomb'], time: NOW - 20 * MINUTE }),
    kill({ id: 3, gear: ['hic'], locationId: GATE + 1 }),
    kill({ id: 4, gear: ['hic'], time: NOW - 5 * 60 * MINUTE }),
    kill({ id: 5, gear: ['hic'], npc: true }),
  ];
  assert.deepEqual(gearAt(kills, GATE, NOW), [{ gear: 'smartbomb', time: NOW - 20 * MINUTE }, { gear: 'dictor', time: NOW - 20 * MINUTE }]);
  assert.deepEqual(gearAt(kills, GATE + 2, NOW), []);
});
