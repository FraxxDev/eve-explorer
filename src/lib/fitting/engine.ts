/** Collega il motore di calcolo EVEShip.fit e ne traduce i risultati. */
import init, { calculate, import_fit, load_sde, save_eft, save_esi_fitting, type Calculation, type Fit, type ItemResult, type Rule } from '@eveshipfit/dogma-engine';
import wasmUrl from '@eveshipfit/dogma-engine/esf_dogma_engine_bg.wasm?url';
import { loadEngineData } from '../data/static.ts';
import { game } from '../state/game.svelte.ts';
import { t } from '../i18n/index.ts';

let ready: Promise<void> | undefined;

export function startEngine(): Promise<void> {
  ready ??= (async () => {
    const [, data] = await Promise.all([init({ module_or_path: wasmUrl }), loadEngineData(game.build)]);
    load_sde(data);
  })().catch((error) => {
    ready = undefined;
    throw error;
  });
  return ready;
}

/** Identificativi degli attributi (i negativi sono aggiunti da EVEShip.fit). */
const A = {
  align: -1, capStable: -6, capLasts: -7, ehp: -43,
  powerOut: 11, powerUsed: 15, speed: 37, cargo: 38, cpuOut: 48, cpuUsed: 49,
  lockRange: 76, signature: 552, scanResolution: 564, warp: 600,
  calibration: 1132, calibrationCost: 1153, sensorStrength: 1371, probeDeviation: 1372, duration: 73, coherence: 1909, virusStrength: 1910,
};
const RELIC_ANALYZERS = 'Data Miners';

export interface FitStats {
  cpu: [used: number, total: number];
  power: [used: number, total: number];
  calibration: [used: number, total: number];
  cargo: [used: number, total: number];
  ehp: number;
  speed: number;
  align: number;
  warp: number;
  signature: number;
  lockRange: number;
  /** Secondi di capacitor con tutto acceso; undefined se stabile. */
  capLasts?: number;
  capStable: number;
  probeStrength?: number;
  /** Errore massimo della sonda in AU e secondi per scansione. */
  probeDeviation?: number;
  probeTime?: number;
  hacking: { name: string; coherence: number; strength: number }[];
  problems: string[];
  missingSkills: { id: number; level: number }[];
}

export function computeStats(fit: Fit, skills: Record<number, number>): FitStats {
  const result = calculate({ ...fit, character: { skills } }, { validate: true });
  const ship = (key: number) => result.ship.attributes.get(key)?.value ?? 0;
  const of = (item: ItemResult | undefined, key: number) => item?.attributes.get(key)?.value;
  const at = (index: number) => fit.items[index];

  const calibration = result.items.reduce((sum, item, i) => sum + (at(i).slot.type === 'rig' ? of(item, A.calibrationCost) ?? 0 : 0), 0);
  const cargo = fit.items.reduce((sum, i) => sum + (i.slot.type === 'cargo' ? game.typeVolume(i.type_id) * (i.quantity ?? 1) : 0), 0);
  const probes = result.items.find((i) => of(i.charge, A.sensorStrength) !== undefined);
  const scanTime = of(probes, A.duration);
  const capLasts = ship(A.capLasts);

  return {
    cpu: [ship(A.cpuUsed), ship(A.cpuOut)], power: [ship(A.powerUsed), ship(A.powerOut)],
    calibration: [calibration, ship(A.calibration)], cargo: [cargo, ship(A.cargo)],
    ehp: ship(A.ehp), speed: ship(A.speed), align: ship(A.align), warp: ship(A.warp),
    signature: ship(A.signature), lockRange: ship(A.lockRange),
    capLasts: capLasts >= 0 ? capLasts : undefined, capStable: ship(A.capStable), probeStrength: of(probes?.charge, A.sensorStrength),
    probeDeviation: of(probes?.charge, A.probeDeviation), probeTime: scanTime && scanTime / 1000,
    hacking: result.items.flatMap((item, i) => {
      const coherence = of(item, A.coherence);
      const isAnalyzer = coherence !== undefined && game.modules.get(at(i).type_id)?.group === RELIC_ANALYZERS;
      return isAnalyzer ? [{ name: game.typeName(at(i).type_id), coherence, strength: of(item, A.virusStrength) ?? 0 }] : [];
    }),
    ...explain(fit, result),
  };
}

function explain(fit: Fit, result: Calculation): Pick<FitStats, 'problems' | 'missingSkills'> {
  const skills = new Map<number, number>();
  const problems = new Set<string>();
  for (const { target, rule } of result.violations ?? []) {
    if (rule.type === 'skill') {
      skills.set(rule.type_id, Math.max(skills.get(rule.type_id) ?? 0, rule.required));
      continue;
    }
    const subject = target.type === 'ship' ? '' : `${game.typeName(fit.items[target.index].type_id)}: `;
    problems.add(subject + describe(rule));
  }
  return { problems: [...problems], missingSkills: [...skills].map(([id, level]) => ({ id, level })) };
}

function describe(rule: Rule): string {
  switch (rule.type) {
    case 'resource': return t.fit.engine.insufficient(t.fit.engine.resources[rule.resource] ?? rule.resource, rule.used.toFixed(1), rule.available.toFixed(1));
    case 'slots': return t.fit.engine.tooManyModules(rule.slot, rule.used, rule.available);
    case 'rig_size': return t.fit.engine.rigSize;
    case 'ship_restricted': return t.fit.engine.shipRestricted;
    case 'charge_group':
    case 'charge_size': return t.fit.engine.badCharge;
    case 'max_group':
    case 'max_type': return t.fit.engine.maxOfType(rule.allowed);
    default: return t.fit.engine.invalid(rule.type);
  }
}

export const parseFit = (text: string): Fit => stripped(import_fit(text).fit);
export const toText = (fit: Fit): string => save_eft(fit);
export const toEsi = save_esi_fitting;

/** Le skill dipendono da chi guarda il fit, quindi non si salvano nel preset. */
function stripped({ name, ship, items }: Fit): Fit {
  return { name, ship, items };
}
export type { Fit };
