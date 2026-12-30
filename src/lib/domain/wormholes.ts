/** Sistemi wormhole (J-space): classe ed effetto della stella, dai dati ufficiali di CCP. Logica pura. */

/** Fenomeni che cambiano le caratteristiche delle navi in tutto il sistema. */
export const PHENOMENA = ['pulsar', 'magnetar', 'blackHole', 'wolfRayet', 'redGiant', 'cataclysmic'] as const;
export type Phenomenon = (typeof PHENOMENA)[number];

/** Caratteristiche toccate dagli effetti, con il nome dell'attributo di CCP. */
export const STATS = {
  shieldHp: 'shieldCapacityMultiplier',
  armorHp: 'armorHPMultiplier',
  signature: 'signatureRadiusMultiplier',
  capRecharge: 'rechargeRateMultiplier',
  capCapacity: 'capacitorCapacityMultiplierSystem',
  neuts: 'energyWarfareStrengthMultiplier',
  armorDamageTaken: 'armorEmDamageResistanceBonus',
  shieldDamageTaken: 'shieldEmDamageResistanceBonus',
  inertia: 'agilityMultiplier',
  velocity: 'maxVelocityMultiplier',
  targetRange: 'maxTargetRangeMultiplier',
  webs: 'stasisWebStrengthMultiplier',
  missileVelocity: 'missileVelocityMultiplier',
  explosionVelocity: 'aoeVelocityMultiplier',
  explosionRadius: 'aoeCloudSizeMultiplier',
  damage: 'damageMultiplierMultiplier',
  smallWeapons: 'smallWeaponDamageMultiplier',
  tracking: 'trackingSpeedMultiplier',
  painters: 'targetPainterStrengthMultiplier',
  localArmorRep: 'armorDamageAmountMultiplier',
  localShieldBoost: 'shieldBonusMultiplier',
  remoteArmorRep: 'armorDamageAmountMultiplierRemote',
  remoteShieldBoost: 'shieldBonusMultiplierRemote',
  capTransfer: 'energyTransferAmountBonus',
  heatDamage: 'heatDamageMultiplier',
  overload: 'overloadBonusMultiplier',
  smartbombRange: 'empFieldRangeMultiplier',
  smartbombDamage: 'smartbombDamageMultiplier',
} as const;
export type Stat = keyof typeof STATS;

/** Attributi che sono già una percentuale; gli altri sono moltiplicatori (1,3 = +30%). */
const PERCENT = new Set<string>([STATS.armorDamageTaken, STATS.shieldDamageTaken]);
/** Le quattro resistenze cambiano sempre insieme: basta la prima (EM) per tutte. */
const SAME_AS = new Set([
  'armorKineticDamageResistanceBonus', 'armorThermalDamageResistanceBonus', 'armorExplosiveDamageResistanceBonus',
  'shieldKineticDamageResistanceBonus', 'shieldThermalDamageResistanceBonus', 'shieldExplosiveDamageResistanceBonus',
]);
/** Attributi comuni a ogni oggetto, senza effetto sulle navi. */
const IGNORED = new Set(['volume', 'radius', 'mass', 'capacity', ...SAME_AS]);
const STAT_OF = new Map<string, Stat>(Object.entries(STATS).map(([stat, name]) => [name, stat as Stat]));

/** Variazione in percento, arrotondata: positiva se la caratteristica cresce. */
export type Change = [stat: Stat, percent: number];

export interface Effect {
  kind: Phenomenon;
  /** Forza dell'effetto: la classe a cui è tarato (1-6). */
  strength: number;
  changes: Change[];
}

/** Sistema: id, nome, classe, id del tipo che porta l'effetto (0 = nessuno). */
export type SystemRow = [id: number, name: string, wormholeClass: number, effect: number];

/** Contenuto di `public/data/wormholes.json`. */
export interface WormholeData {
  build: number;
  systems: SystemRow[];
  /** Per id del tipo che porta l'effetto. */
  effects: Record<number, Effect>;
}

export interface WormholeSystem {
  id: number;
  name: string;
  wormholeClass: number;
  effect?: Effect;
}

/** C1-C6, Thera, sistemi frantumati per sole fregate, sistemi dei Drifter. */
export type ClassKind = 'normal' | 'thera' | 'small' | 'drifter';

const THERA_CLASS = 12;
const SMALL_SHIP_CLASS = 13;
const DRIFTER_CLASSES = [14, 15, 16, 17, 18];
/** Classi tenute nei dati: le altre sono Abisso, spazio conosciuto e regioni di prova. */
export const KEPT_CLASSES = new Set([1, 2, 3, 4, 5, 6, THERA_CLASS, SMALL_SHIP_CLASS, ...DRIFTER_CLASSES]);

export function classKind(wormholeClass: number): ClassKind {
  if (wormholeClass === THERA_CLASS) return 'thera';
  if (wormholeClass === SMALL_SHIP_CLASS) return 'small';
  if (DRIFTER_CLASSES.includes(wormholeClass)) return 'drifter';
  return 'normal';
}

/** Quanto sono pericolosi gli Sleeper dei siti: cresce con la classe. */
export type SleeperDanger = 'low' | 'high' | 'extreme';

export function sleeperDanger(wormholeClass: number): SleeperDanger | undefined {
  const kind = classKind(wormholeClass);
  if (kind === 'drifter') return 'extreme';
  if (kind !== 'normal') return undefined;
  return wormholeClass <= 2 ? 'low' : wormholeClass <= 4 ? 'high' : 'extreme';
}

/** Riconosce il nome di un effetto di CCP, es. "Class 3 Wolf Rayet Effects". */
export function readEffectName(name: string): { kind: Phenomenon; strength: number } | undefined {
  const match = /^Class (\d) (Pulsar|Magnetar|Black Hole|Wolf Rayet|Red Giant|Cataclysmic Variable) Effects$/.exec(name.trim());
  if (!match) return undefined;
  const kinds: Record<string, Phenomenon> = {
    Pulsar: 'pulsar', Magnetar: 'magnetar', 'Black Hole': 'blackHole', 'Wolf Rayet': 'wolfRayet', 'Red Giant': 'redGiant', 'Cataclysmic Variable': 'cataclysmic',
  };
  return { kind: kinds[match[2]], strength: Number(match[1]) };
}

/**
 * Trasforma gli attributi di un effetto in variazioni leggibili. Gli attributi sconosciuti finiscono in `unknown`,
 * così chi genera i dati si accorge di un effetto nuovo.
 */
export function readChanges(attributes: [name: string, value: number][]): { changes: Change[]; unknown: string[] } {
  const changes: Change[] = [];
  const unknown: string[] = [];
  for (const [name, value] of attributes) {
    if (IGNORED.has(name)) continue;
    const stat = STAT_OF.get(name);
    if (!stat) {
      unknown.push(name);
      continue;
    }
    const percent = PERCENT.has(name) ? value : (value - 1) * 100;
    changes.push([stat, Math.round(percent)]);
  }
  return { changes, unknown };
}

/** Accetta "J123456", "j123456" e spazi in più. */
const normalize = (text: string) => text.trim().toUpperCase();

export class Wormholes {
  private readonly byId = new Map<number, WormholeSystem>();
  private readonly byName = new Map<string, WormholeSystem>();

  constructor(data: WormholeData) {
    for (const [id, name, wormholeClass, effect] of data.systems) {
      const system: WormholeSystem = { id, name, wormholeClass, effect: data.effects[effect] };
      this.byId.set(id, system);
      this.byName.set(normalize(name), system);
    }
  }

  get(id: number): WormholeSystem | undefined {
    return this.byId.get(id);
  }

  /** Cerca per nome esatto, senza badare a maiuscole e spazi. */
  find(name: string): WormholeSystem | undefined {
    return this.byName.get(normalize(name));
  }

  get size(): number {
    return this.byId.size;
  }
}
