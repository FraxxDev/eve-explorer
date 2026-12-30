import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { THERA } from '../src/lib/config.ts';
import { convertWormholes, type WormholeFile } from '../src/lib/data/wormholes.ts';
import { classKind, PHENOMENA, readChanges, readEffectName, sleeperDanger, Wormholes, type WormholeData } from '../src/lib/domain/wormholes.ts';

const data: WormholeData = JSON.parse(readFileSync(new URL('../public/data/wormholes.json', import.meta.url), 'utf8'));
const all = new Wormholes(data);

test('wormhole: riconosce il nome degli effetti di CCP', () => {
  assert.deepEqual(readEffectName('Class 3 Wolf Rayet Effects'), { kind: 'wolfRayet', strength: 3 });
  assert.deepEqual(readEffectName('Class 6 Cataclysmic Variable Effects'), { kind: 'cataclysmic', strength: 6 });
  assert.deepEqual(readEffectName('Class 1 Black Hole Effects'), { kind: 'blackHole', strength: 1 });
  assert.equal(readEffectName('Strong Metaliminal Electrical Storm'), undefined, 'le tempeste non sono effetti dei wormhole');
});

test('wormhole: moltiplicatori in percento, resistenze contate una volta, attributi nuovi segnalati', () => {
  const { changes, unknown } = readChanges([
    ['volume', 20], ['shieldCapacityMultiplier', 1.3], ['rechargeRateMultiplier', 0.85],
    ['armorEmDamageResistanceBonus', 15], ['armorKineticDamageResistanceBonus', 15], ['somethingNew', 2],
  ]);
  assert.deepEqual(changes, [['shieldHp', 30], ['capRecharge', -15], ['armorDamageTaken', 15]]);
  assert.deepEqual(unknown, ['somethingNew']);
  assert.deepEqual(readChanges([['smallWeaponDamageMultiplier', 2.16]]).changes, [['smallWeapons', 116]], 'arrotonda');
});

test('wormhole: classi e pericolo degli Sleeper', () => {
  assert.equal(classKind(3), 'normal');
  assert.equal(classKind(12), 'thera');
  assert.equal(classKind(13), 'small');
  assert.equal(classKind(16), 'drifter');
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(sleeperDanger), ['low', 'low', 'high', 'high', 'extreme', 'extreme']);
  assert.equal(sleeperDanger(12), undefined, 'Thera ha regole sue');
  assert.equal(sleeperDanger(13), undefined);
  assert.equal(sleeperDanger(15), 'extreme');
});

test('wormhole: ricerca per nome senza badare a maiuscole e spazi', () => {
  const small = new Wormholes({ build: 1, systems: [[31000007, 'J105443', 1, 0], [31000008, 'J100744', 1, 30846]], effects: { 30846: { kind: 'cataclysmic', strength: 1, changes: [['capCapacity', 30]] } } });
  assert.equal(small.find(' j105443 ')?.id, 31000007);
  assert.equal(small.find('J105443')?.effect, undefined);
  assert.equal(small.get(31000008)?.effect?.kind, 'cataclysmic');
  assert.equal(small.find('Jita'), undefined);
});

test('wormhole: conversione dall\'archivio CCP', async () => {
  const files: Record<WormholeFile, any[]> = {
    _sde: [{ buildNumber: 42 }],
    mapConstellations: [{ _key: 21000001, wormholeClassID: 2 }, { _key: 21000002, wormholeClassID: 19 }, { _key: 21000003, wormholeClassID: 12 }],
    types: [
      { _key: 30865, groupID: 920, name: { en: 'Class 2 Pulsar Effects' } },
      { _key: 30866, groupID: 920, name: { en: 'Class 3 Pulsar Effects' } },
      { _key: 56057, groupID: 920, name: { en: 'Strong Metaliminal Electrical Storm' } },
      { _key: 587, groupID: 25, name: { en: 'Rifter' } },
    ],
    dogmaAttributes: [{ _key: 146, name: 'shieldCapacityMultiplier' }, { _key: 161, name: 'volume' }, { _key: 9999, name: 'brandNew' }],
    typeDogma: [
      { _key: 30865, dogmaAttributes: [{ attributeID: 146, value: 1.44 }, { attributeID: 161, value: 20 }, { attributeID: 9999, value: 3 }] },
      { _key: 30866, dogmaAttributes: [{ attributeID: 146, value: 1.58 }] },
    ],
    mapSecondarySuns: [{ solarSystemID: 31000100, effectBeaconTypeID: 30865 }],
    mapSolarSystems: [
      { _key: 30000142, name: { en: 'Jita' }, constellationID: 20000020 },
      { _key: 31000100, name: { en: 'J111111' }, constellationID: 21000001 },
      { _key: 31000101, name: { en: 'J222222' }, constellationID: 21000001, wormholeClassID: 13 },
      { _key: 31000005, name: { en: 'Thera' }, constellationID: 21000003 },
      { _key: 32000001, name: { en: 'AD001' }, constellationID: 21000002 },
    ],
  };
  const { data: converted, unknown } = await convertWormholes((file) => files[file]);
  assert.equal(converted.build, 42);
  assert.deepEqual(converted.systems, [[31000005, 'Thera', 12, 0], [31000100, 'J111111', 2, 30865], [31000101, 'J222222', 13, 0]], 'niente spazio conosciuto né Abisso');
  assert.deepEqual(converted.effects, { 30865: { kind: 'pulsar', strength: 2, changes: [['shieldHp', 44]] } }, 'solo gli effetti usati');
  assert.deepEqual(unknown, ['brandNew']);
});

test('wormhole: i dati inclusi coprono il J-space', () => {
  assert.ok(all.size > 2500, `${all.size} sistemi`);
  assert.equal(all.get(THERA)?.wormholeClass, 12);
  assert.equal(all.find('J105443')?.wormholeClass, 1);
  const classes = new Set(data.systems.map((s) => s[2]));
  for (const c of [1, 2, 3, 4, 5, 6, 12, 13]) assert.ok(classes.has(c), `classe ${c}`);
  const effects = Object.values(data.effects);
  assert.deepEqual(new Set(effects.map((e) => e.kind)), new Set(PHENOMENA));
  for (const effect of effects) assert.ok(effect.changes.length >= 4, `${effect.kind} ${effect.strength}`);
  for (const [, , , effect] of data.systems) assert.ok(effect === 0 || data.effects[effect], `effetto ${effect}`);
});
