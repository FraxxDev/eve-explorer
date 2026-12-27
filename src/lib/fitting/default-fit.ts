/** Fit di partenza per exploration, adattato agli slot della nave scelta. */
import type { Fit, FitItem } from '@eveshipfit/dogma-engine';
import type { HullInfo } from '../data/types.ts';
import { t } from '../i18n/index.ts';

/** Microwarpdrive da fregata equivalenti: si usa il più economico del momento. */
export const MWD_NAMES = [
  '5MN Cold-Gas Enduring Microwarpdrive',
  '5MN Microwarpdrive I',
  '5MN Quad LiF Restrained Microwarpdrive',
  '5MN Y-T8 Compact Microwarpdrive',
];
const RELIC = 'Relic Analyzer I';
const DATA = 'Data Analyzer I';
const RANGEFINDING = 'Scan Rangefinding Array I';
const NANOFIBER = 'Nanofiber Internal Structure I';
const LAUNCHER = 'Core Probe Launcher I';
const PROBE = 'Core Scanner Probe I';
const RIGS = ['Small Emission Scope Sharpener I', 'Small Memetic Algorithm Bank I'];
/** 8 sonde nel launcher e 8 nella stiva: 16 in totale. */
const SPARE_PROBES = 8;

/** Con pochi slot medi gli analyzer hanno la precedenza su velocità e scansione. */
function mediumModules(count: number, mwd: string): string[] {
  if (count >= 4) return [mwd, RELIC, DATA, RANGEFINDING];
  if (count === 3) return [mwd, RELIC, DATA];
  return [RELIC, DATA].slice(0, count);
}

export function defaultFit(hull: HullInfo, idOf: (name: string) => number | undefined, mwd = MWD_NAMES[0]): Fit {
  const id = (name: string) => {
    const found = idOf(name);
    if (found === undefined) throw new Error(t.fit.notInCatalogue(name));
    return found;
  };
  const items: FitItem[] = [];
  if (hull.slots.high) items.push({ type_id: id(LAUNCHER), slot: { type: 'high', index: 0 }, state: 'active', charge: { type_id: id(PROBE) } });
  mediumModules(hull.slots.medium, mwd).forEach((name, index) =>
    items.push({ type_id: id(name), slot: { type: 'medium', index }, state: name === RANGEFINDING ? 'online' : 'active' }));
  for (let index = 0; index < hull.slots.low; index++) items.push({ type_id: id(NANOFIBER), slot: { type: 'low', index }, state: 'online' });
  if (hull.rigSize === 1) RIGS.slice(0, hull.slots.rig).forEach((name, index) => items.push({ type_id: id(name), slot: { type: 'rig', index }, state: 'online' }));
  items.push({ type_id: id(PROBE), slot: { type: 'cargo' }, quantity: SPARE_PROBES, state: 'offline' });
  return { name: `${hull.name} Explorer`, ship: { type_id: hull.id }, items };
}
