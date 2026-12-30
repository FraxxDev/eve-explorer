/** Classe ed effetto dei sistemi wormhole: conversione dall'archivio CCP e caricamento. Non cambiano tra una versione e l'altra. */
import { KEPT_CLASSES, readChanges, readEffectName, type Effect, type SystemRow, type WormholeData } from '../domain/wormholes.ts';
import { t } from '../i18n/index.ts';

/** File dell'archivio CCP che servono. */
export const WORMHOLE_FILES = ['_sde', 'mapSolarSystems', 'mapConstellations', 'mapSecondarySuns', 'types', 'typeDogma', 'dogmaAttributes'] as const;
export type WormholeFile = (typeof WORMHOLE_FILES)[number];
export type WormholeRows = (file: WormholeFile) => AsyncIterable<any> | Iterable<any>;

/** Gli id dei sistemi J-space partono da qui. */
const FIRST_WORMHOLE = 31_000_000;
/** Gruppo dei tipi che portano un effetto su tutto il sistema. */
const EFFECT_BEACON_GROUP = 920;

export async function convertWormholes(rows: WormholeRows): Promise<{ data: WormholeData; unknown: string[] }> {
  let build = 0;
  for await (const r of rows('_sde')) build = r.buildNumber;

  const classOfConstellation = new Map<number, number>();
  for await (const c of rows('mapConstellations')) if (c.wormholeClassID) classOfConstellation.set(c._key, c.wormholeClassID);

  const beacons = new Map<number, ReturnType<typeof readEffectName> & {}>();
  for await (const type of rows('types')) {
    if (type.groupID !== EFFECT_BEACON_GROUP) continue;
    const effect = readEffectName(type.name?.en ?? '');
    if (effect) beacons.set(type._key, effect);
  }

  const attributeNames = new Map<number, string>();
  for await (const a of rows('dogmaAttributes')) attributeNames.set(a._key, a.name);

  const effects: Record<number, Effect> = {};
  const unknown = new Set<string>();
  for await (const d of rows('typeDogma')) {
    const beacon = beacons.get(d._key);
    if (!beacon) continue;
    const read = readChanges((d.dogmaAttributes ?? []).map((a: any) => [attributeNames.get(a.attributeID) ?? String(a.attributeID), a.value]));
    read.unknown.forEach((name) => unknown.add(name));
    effects[d._key] = { ...beacon, changes: read.changes };
  }

  const effectOf = new Map<number, number>();
  for await (const s of rows('mapSecondarySuns')) if (effects[s.effectBeaconTypeID]) effectOf.set(s.solarSystemID, s.effectBeaconTypeID);

  const systems: SystemRow[] = [];
  for await (const s of rows('mapSolarSystems')) {
    if (s._key < FIRST_WORMHOLE) continue;
    const wormholeClass = s.wormholeClassID ?? classOfConstellation.get(s.constellationID);
    if (!KEPT_CLASSES.has(wormholeClass)) continue;
    systems.push([s._key, s.name.en, wormholeClass, effectOf.get(s._key) ?? 0]);
  }
  systems.sort((a, b) => a[0] - b[0]);

  const used = new Set(systems.map((s) => s[3]));
  for (const id of Object.keys(effects)) if (!used.has(Number(id))) delete effects[Number(id)];
  return { data: { build, systems, effects }, unknown: [...unknown] };
}

let loading: Promise<WormholeData> | undefined;

/** Scarica il file solo la prima volta che serve. */
export function loadWormholes(): Promise<WormholeData> {
  loading ??= fetch('./data/wormholes.json').then((r) => {
    if (!r.ok) throw new Error(t.data.missingFile('wormholes.json'));
    return r.json();
  }).catch((error) => {
    loading = undefined;
    throw error;
  });
  return loading;
}
