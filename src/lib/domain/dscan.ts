/**
 * Lettura delle righe copiate dallo scanner direzionale (D-Scan) e riassunto: navi per classe, sulla griglia o
 * lontane, oggetti piazzati e ciò che merita attenzione. Logica pura: i gruppi dei tipi arrivano da chi chiama.
 */

/** Oltre questa distanza un oggetto non è sulla tua griglia. */
export const ON_GRID_KM = 8_000;
const KM_PER_AU = 149_597_870.7;

export type DscanKind = 'ship' | 'bubble' | 'probe' | 'combatProbe' | 'drone' | 'deployable' | 'structure' | 'other';

export interface DscanRow {
  name: string;
  type: string;
  typeId?: number;
  /** Assente se lo scanner non dà la distanza ("-"). */
  km?: number;
}

/** Cosa è un tipo, secondo i dati del gioco. */
export interface TypeFacts {
  kind: DscanKind;
  /** Gruppo della nave, come "Interdictor"; per gli altri oggetti il nome del tipo. */
  group: string;
}

/** Navi che possono occultarsi e viaggiare occultate: possono sparire dallo scanner. */
export const CLOAKY = new Set(['Covert Ops', 'Force Recon Ship', 'Stealth Bomber', 'Black Ops', 'Blockade Runner', 'Strategic Cruiser', 'Expedition Frigate']);
/** Navi che fermano il warp con una bolla. */
export const WARP_STOPPERS = new Set(['Interdictor', 'Heavy Interdiction Cruiser']);
export const CAPITALS = new Set(['Carrier', 'Dreadnought', 'Lancer Dreadnought', 'Supercarrier', 'Titan', 'Force Auxiliary', 'Command Carrier', 'Capital Industrial Ship']);

/**
 * Distanza in km da un testo come "1,234 km", "1.234 km", "500 m" o "2.1 AU", con i separatori di ogni lingua.
 * Un solo separatore seguito da tre cifre è delle migliaia; altrimenti l'ultimo separatore è la virgola decimale.
 */
export function readDistance(text: string): number | undefined {
  const match = /^([\d.,'\s\u00a0\u202f]+?)\s*(km|m|au|ua)$/i.exec(text.trim());
  if (!match) return undefined;
  const digits = match[1].replace(/[\s\u00a0\u202f']/g, '');
  const separators = digits.match(/[.,]/g) ?? [];
  const last = Math.max(digits.lastIndexOf('.'), digits.lastIndexOf(','));
  const thousands = last < 0 || (new Set(separators).size === 1 && digits.length - last - 1 === 3 && match[2].toLowerCase() !== 'au' && match[2].toLowerCase() !== 'ua');
  const number = Number(thousands ? digits.replace(/[.,]/g, '') : `${digits.slice(0, last).replace(/[.,]/g, '')}.${digits.slice(last + 1)}`);
  if (!Number.isFinite(number)) return undefined;
  const unit = match[2].toLowerCase();
  return unit === 'm' ? number / 1000 : unit === 'km' ? number : number * KM_PER_AU;
}

/** Righe del D-Scan: id del tipo, nome, tipo, distanza. Accetta anche le righe senza id. Le altre si scartano. */
export function parseDscan(text: string): DscanRow[] {
  const rows: DscanRow[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const columns = raw.split('\t').map((c) => c.trim());
    const withId = columns.length >= 4 && /^\d+$/.test(columns[0]);
    const [id, name, type, distance] = withId ? columns : columns.length === 3 ? ['', ...columns] : [];
    if (!type) continue;
    const km = distance === '-' ? undefined : readDistance(distance);
    if (distance !== '-' && km === undefined) continue;
    rows.push({ name, type, typeId: id ? Number(id) : undefined, km });
  }
  return rows;
}

/**
 * Tipo di oggetto dai dati del gioco: gruppo della nave, se è una nave, e percorso nelle categorie del mercato.
 * Le capsule non sono navi da fit, ma sullo scanner vogliono dire un pilota.
 */
export function kindOf(type: string, hullGroup: string | undefined, marketPath: readonly string[]): TypeFacts {
  if (hullGroup) return { kind: 'ship', group: hullGroup };
  if (/^capsule\b/i.test(type)) return { kind: 'ship', group: 'Capsule' };
  if (marketPath.includes('Warp Disruption Fields') || marketPath.includes('Interdiction Probes')) return { kind: 'bubble', group: type };
  if (marketPath.includes('Scan Probes')) return { kind: /combat/i.test(type) ? 'combatProbe' : 'probe', group: type };
  if (marketPath[0] === 'Drones') return { kind: 'drone', group: type };
  if (marketPath.includes('Deployable Structures')) return { kind: 'deployable', group: type };
  if (marketPath[0] === 'Structures') return { kind: 'structure', group: type };
  return { kind: 'other', group: type };
}

export interface Count {
  name: string;
  onGrid: number;
  offGrid: number;
}

export interface ShipClass extends Count {
  /** Tipi di nave della classe, dal più numeroso. */
  types: { name: string; count: number }[];
}

export type AlertKind = 'bubble' | 'warpStopper' | 'combatProbes' | 'capitals' | 'cloaky';

export interface DscanAlert extends Omit<Count, 'name'> {
  kind: AlertKind;
}

export interface DscanSummary {
  ships: Omit<Count, 'name'>;
  classes: ShipClass[];
  /** Bolle e altri oggetti piazzati. */
  deployables: Count[];
  structures: Count[];
  probes: number;
  drones: number;
  others: number;
  alerts: DscanAlert[];
}

const onGrid = (row: DscanRow): boolean => row.km !== undefined && row.km <= ON_GRID_KM;
const byCount = (a: Count, b: Count): number => b.onGrid + b.offGrid - (a.onGrid + a.offGrid) || a.name.localeCompare(b.name);

function tally(map: Map<string, Count>, name: string, row: DscanRow): Count {
  const count = map.get(name) ?? { name, onGrid: 0, offGrid: 0 };
  map.set(name, count);
  count[onGrid(row) ? 'onGrid' : 'offGrid']++;
  return count;
}

/** Il primo allarme è il più grave: bolle, poi chi le lancia, poi chi ti cerca, poi le capital, poi chi si nasconde. */
const ALERT_ORDER: AlertKind[] = ['bubble', 'warpStopper', 'combatProbes', 'capitals', 'cloaky'];

function alertOf(facts: TypeFacts): AlertKind | undefined {
  if (facts.kind === 'bubble') return 'bubble';
  if (facts.kind === 'combatProbe') return 'combatProbes';
  if (facts.kind !== 'ship') return undefined;
  if (WARP_STOPPERS.has(facts.group)) return 'warpStopper';
  if (CAPITALS.has(facts.group)) return 'capitals';
  if (CLOAKY.has(facts.group)) return 'cloaky';
  return undefined;
}

export function summarize(rows: readonly DscanRow[], describe: (row: DscanRow) => TypeFacts): DscanSummary {
  const ships = { onGrid: 0, offGrid: 0 };
  const classes = new Map<string, Count>();
  const types = new Map<string, Map<string, number>>();
  const deployables = new Map<string, Count>();
  const structures = new Map<string, Count>();
  const alerts = new Map<AlertKind, Count>();
  let probes = 0, drones = 0, others = 0;
  for (const row of rows) {
    const facts = describe(row);
    const alert = alertOf(facts);
    if (alert) tally(alerts, alert, row);
    if (facts.kind === 'ship') {
      ships[onGrid(row) ? 'onGrid' : 'offGrid']++;
      tally(classes, facts.group, row);
      const inClass = types.get(facts.group) ?? new Map<string, number>();
      types.set(facts.group, inClass.set(row.type, (inClass.get(row.type) ?? 0) + 1));
    } else if (facts.kind === 'bubble' || facts.kind === 'deployable') tally(deployables, facts.group, row);
    else if (facts.kind === 'structure') tally(structures, facts.group, row);
    else if (facts.kind === 'probe' || facts.kind === 'combatProbe') probes++;
    else if (facts.kind === 'drone') drones++;
    else others++;
  }
  return {
    ships,
    classes: [...classes.values()].sort(byCount).map((c) => ({
      ...c,
      types: [...types.get(c.name)!].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
    })),
    deployables: [...deployables.values()].sort(byCount),
    structures: [...structures.values()].sort(byCount),
    probes, drones, others,
    alerts: ALERT_ORDER.flatMap((kind) => {
      const count = alerts.get(kind);
      return count ? [{ kind, onGrid: count.onGrid, offGrid: count.offGrid }] : [];
    }),
  };
}
