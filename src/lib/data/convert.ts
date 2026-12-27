/**
 * Converte i file JSONL dell'archivio CCP nei formati compatti dell'app.
 * Funzioni pure: usate sia da `scripts/build-data.ts` sia dal worker "Aggiorna dati".
 */
import type { GroupRow } from '../domain/catalogue.ts';
import { pirateOf } from './pirates.ts';
import type { Amount, Blueprint, ChargeInfo, FitCatalog, GameData, HullInfo, MapData, MarketRow, ModuleInfo, Need, Ore, ProductionData, SkillData, SlotKind } from './types.ts';

/** File dell'archivio CCP necessari alla conversione. */
export const SDE_FILES = [
  '_sde', 'mapSolarSystems', 'mapStargates', 'mapRegions', 'mapConstellations',
  'npcStations', 'types', 'groups', 'marketGroups', 'typeDogma', 'cloneGrades',
  'blueprints', 'planetSchematics', 'typeMaterials', 'compressibleTypes',
] as const;

export type SdeFile = (typeof SDE_FILES)[number];
/** Fornisce le righe di un file, già interpretate come JSON. */
export type RowReader = (file: SdeFile) => AsyncIterable<any> | Iterable<any>;

const CATEGORY = { ship: 6, module: 7, charge: 8, skill: 16 };
const SLOT_EFFECT: Record<number, SlotKind> = { 11: 'low', 12: 'high', 13: 'medium', 2663: 'rig' };
const ATTR = {
  cpuOutput: 48, powerOutput: 11, low: 12, medium: 13, high: 14, rig: 1137, cpu: 50, power: 30, rigSize: 1547, chargeSize: 128, tech: 422,
  rank: 275, primary: 180, secondary: 181 };
/** Attributi dei requisiti: skill e livello. */
const NEEDS = [[182, 277], [183, 278], [184, 279], [1285, 1286], [1289, 1287], [1290, 1288]];
const ASTEROID = 25;
const BLUEPRINT = 9;
const GAS_GROUP = 711;
const CHARGE_GROUPS = [604, 605, 606, 609, 610];

/** Regione riservata a CCP, scollegata dal resto della mappa. */
const DEV_REGION = 10000004;

/** Coordinate della mappa in unità comode (1 unità = 1e15 m). */
const SCALE = 1e15;
const round = (n: number, digits: number) => Number(n.toFixed(digits));

export async function convertMap(rows: RowReader): Promise<MapData> {
  let build = 0;
  let released = '';
  for await (const r of rows('_sde')) {
    build = r.buildNumber;
    released = r.releaseDate;
  }

  const stations = new Map<number, number>();
  for await (const s of rows('npcStations')) stations.set(s.solarSystemID, (stations.get(s.solarSystemID) ?? 0) + 1);

  const regionNames = new Map<number, string>();
  for await (const r of rows('mapRegions')) regionNames.set(r._key, r.name.en);
  const constellationNames = new Map<number, string>();
  for await (const c of rows('mapConstellations')) constellationNames.set(c._key, c.name.en);

  const map: MapData = { build, released, regions: [], constellations: [], systems: [], gates: [] };
  const regionIndex = new Map<number, number>();
  const constellationIndex = new Map<number, number>();
  const systemIndex = new Map<number, number>();

  for await (const s of rows('mapSolarSystems')) {
    const isKnownSpace = s._key < 31000000 && s.stargateIDs?.length && s.position2D && s.regionID !== DEV_REGION;
    if (!isKnownSpace) continue;
    if (!regionIndex.has(s.regionID)) {
      const name = regionNames.get(s.regionID) ?? '?';
      regionIndex.set(s.regionID, map.regions.push({ id: s.regionID, name, pirate: pirateOf(name) }) - 1);
    }
    if (!constellationIndex.has(s.constellationID)) {
      constellationIndex.set(s.constellationID, map.constellations.push(constellationNames.get(s.constellationID) ?? '?') - 1);
    }
    systemIndex.set(s._key, map.systems.push([
      s._key, s.name.en, round(s.securityStatus, 4),
      round(s.position2D.x / SCALE, 2), round(s.position2D.y / SCALE, 2),
      regionIndex.get(s.regionID)!, constellationIndex.get(s.constellationID)!, stations.get(s._key) ?? 0,
    ]) - 1);
  }

  for await (const g of rows('mapStargates')) {
    const a = systemIndex.get(g.solarSystemID);
    const b = systemIndex.get(g.destination.solarSystemID);
    if (a !== undefined && b !== undefined && a < b) map.gates.push([a, b]);
  }
  return map;
}

interface DogmaRow {
  attrs: Map<number, number>;
  slot?: SlotKind;
}

async function readDogma(rows: RowReader): Promise<Map<number, DogmaRow>> {
  const dogma = new Map<number, DogmaRow>();
  for await (const d of rows('typeDogma')) {
    const attrs = new Map<number, number>(d.dogmaAttributes?.map((a: any) => [a.attributeID, a.value]));
    const effect = d.dogmaEffects?.find((e: any) => SLOT_EFFECT[e.effectID]);
    dogma.set(d._key, { attrs, slot: effect && SLOT_EFFECT[effect.effectID] });
  }
  return dogma;
}

export async function convertTypes(rows: RowReader, build: number): Promise<Pick<GameData, 'market' | 'tree' | 'fit'> & { rocks: Rock[]; plans: Set<number>; training: SkillData }> {
  const groups = new Map<number, { category: number; name: string }>();
  for await (const g of rows('groups')) groups.set(g._key, { category: g.categoryID, name: g.name.en });
  const tree: GroupRow[] = [];
  for await (const g of rows('marketGroups')) tree.push([g._key, g.name.en, g.parentGroupID ?? 0]);
  const dogma = await readDogma(rows);

  const market: MarketRow[] = [];
  const hulls: HullInfo[] = [];
  const modules: ModuleInfo[] = [];
  const charges: ChargeInfo[] = [];
  const skills: Record<number, string> = {};
  const rocks: Rock[] = [];
  const plans = new Set<number>();
  const training: SkillData = { build, groups: [], skills: {}, needs: {} };

  for await (const t of rows('types')) {
    if (!t.published) continue;
    const id: number = t._key;
    const name: string = t.name.en;
    const group = groups.get(t.groupID)!;
    const d = dogma.get(id);
    const attr = (key: number) => d?.attrs.get(key);
    if (t.marketGroupID) {
      const row: MarketRow = [id, name, t.packagedVolume ?? t.volume ?? 0, t.marketGroupID];
      if (t.metaGroupID) row.push(t.metaGroupID);
      market.push(row);
    }

    if (t.groupID === GAS_GROUP) rocks.push({ id, kind: 'gas', batch: t.portionSize ?? 1 });
    else if (group.category === ASTEROID) rocks.push({ id, kind: oreKind(group.name), batch: t.portionSize ?? 1 });
    if (group.category === BLUEPRINT) plans.add(id);
    if (group.category === CATEGORY.skill) {
      skills[id] = name;
      if (!training.groups.includes(group.name)) training.groups.push(group.name);
      training.skills[id] = [attr(ATTR.rank) ?? 1, attr(ATTR.primary) ?? 0, attr(ATTR.secondary) ?? 0, training.groups.indexOf(group.name)];
    }
    if (t.marketGroupID || group.category === CATEGORY.skill) {
      const needs = NEEDS.flatMap(([skill, level]): Need[] => (attr(skill) && attr(level) ? [[attr(skill)!, attr(level)!]] : []));
      if (needs.length) training.needs[id] = needs;
    }
    if (group.category === CATEGORY.ship && t.marketGroupID) {
      const slots = { high: attr(ATTR.high) ?? 0, medium: attr(ATTR.medium) ?? 0, low: attr(ATTR.low) ?? 0, rig: attr(ATTR.rig) ?? 0 };
      hulls.push({ id, name, group: group.name, slots, cargo: t.capacity ?? 0, tech: attr(ATTR.tech) ?? 1, rigSize: attr(ATTR.rigSize) ?? 0, cpu: attr(ATTR.cpuOutput) ?? 0, power: attr(ATTR.powerOutput) ?? 0 });
    }
    if (group.category === CATEGORY.module && d?.slot && t.marketGroupID) {
      const accepted = CHARGE_GROUPS.map(attr).filter((v): v is number => !!v);
      modules.push({
        id, name, group: group.name, slot: d.slot, meta: t.metaGroupID ?? 1,
        cpu: attr(ATTR.cpu) ?? 0, power: attr(ATTR.power) ?? 0,
        ...(attr(ATTR.rigSize) && { rigSize: attr(ATTR.rigSize) }),
        ...(accepted.length && { charges: accepted, chargeSize: attr(ATTR.chargeSize), capacity: t.capacity ?? 0 }),
      });
    }
    if (group.category === CATEGORY.charge && t.marketGroupID) {
      charges.push({ id, name, groupId: t.groupID, volume: t.volume ?? 0, size: attr(ATTR.chargeSize) });
    }
  }

  const alpha: Record<number, number> = {};
  for await (const grade of rows('cloneGrades')) {
    for (const s of grade.skills) alpha[s.typeID] = Math.max(alpha[s.typeID] ?? 0, s.level);
  }

  const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);
  return { market, tree, rocks, plans, training, fit: { build, hulls: hulls.sort(byName), modules: modules.sort(byName), charges, skills, alpha } };
}

/** Minerali e gas trovati leggendo gli oggetti. */
type Rock = Pick<Ore, 'id' | 'kind' | 'batch'>;
/** Categorie di mercato dei minerali lunari e del ghiaccio, per nome del gruppo. */
const oreKind = (group: string): Ore['kind'] => (/moon/i.test(group) ? 'moon' : /^ice$/i.test(group) ? 'ice' : 'ore');

/**
 * Pianeti, progetti e minerali. `sold` contiene ciò che ha un mercato: il resto non si può valutare.
 * `plans` sono i progetti pubblicati: tra gli altri ce n'è qualcuno di prova.
 */
export async function convertProduction(rows: RowReader, build: number, sold: Set<number>, rocks: Rock[], plans: Set<number>): Promise<ProductionData> {
  const amounts = (list: any[] = [], id = 'typeID'): Amount[] => list.map((m) => [m[id], m.quantity]);

  const schematics: ProductionData['schematics'] = [];
  for await (const s of rows('planetSchematics')) {
    schematics.push({ id: s._key, time: s.cycleTime, output: amounts(s.types.filter((x: any) => !x.isInput))[0], inputs: amounts(s.types.filter((x: any) => x.isInput)) });
  }

  const blueprints: Blueprint[] = [];
  for await (const b of rows('blueprints')) {
    if (!plans.has(b._key)) continue;
    for (const [name, activity] of [['manufacturing', 1], ['reaction', 11]] as const) {
      const job = b.activities?.[name];
      const output = job?.products?.[0];
      if (!output || !job.materials?.length || !sold.has(output.typeID)) continue;
      blueprints.push({ id: b._key, activity, time: job.time, output: [output.typeID, output.quantity], materials: amounts(job.materials) });
    }
  }

  const compressed = new Map<number, number>();
  for await (const c of rows('compressibleTypes')) compressed.set(c._key, c.compressedTypeID);
  const ores = new Map<number, Ore>();
  for (const rock of rocks) {
    const into = compressed.get(rock.id);
    if (into && sold.has(rock.id)) ores.set(rock.id, { ...rock, compressed: into, yields: [] });
  }
  for await (const m of rows('typeMaterials')) {
    const ore = ores.get(m._key);
    if (ore) ore.yields = amounts(m.materials, 'materialTypeID');
  }
  return { build, schematics, blueprints, ores: [...ores.values()] };
}

export async function convertAll(rows: RowReader): Promise<GameData & { production: ProductionData; training: SkillData }> {
  const map = await convertMap(rows);
  const { rocks, plans, ...types } = await convertTypes(rows, map.build);
  const production = await convertProduction(rows, map.build, new Set(types.market.map(([id]) => id)), rocks, plans);
  return { map, ...types, production };
}
