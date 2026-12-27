/** API CCP del personaggio collegato. Ogni funzione riceve chi fornisce il token. */
import type { EsiFitting } from '@eveshipfit/dogma-engine';
import type { AssetRow } from '../domain/assets.ts';
import type { Attributes, Known, Queued } from '../domain/skills.ts';
import type { Entry, MyOrder } from '../domain/wallet.ts';
import { esi } from './esi.ts';

export interface Access {
  characterId: number;
  token: () => Promise<string>;
}

async function call<T>(access: Access, path: string, init: RequestInit = {}): Promise<T> {
  const headers = { ...init.headers, Authorization: `Bearer ${await access.token()}` };
  const response = await esi(path, { ...init, headers });
  return response.status === 204 ? (undefined as T) : response.json();
}

const post = (body: unknown): RequestInit => ({
  method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' },
});

const of = (a: Access) => `/characters/${a.characterId}`;

export const getLocation = async (a: Access) => (await call<{ solar_system_id: number }>(a, `${of(a)}/location`)).solar_system_id;

export const getShip = (a: Access) => call<{ ship_item_id: number; ship_name: string; ship_type_id: number }>(a, `${of(a)}/ship`);

export const getWallet = (a: Access) => call<number>(a, `${of(a)}/wallet`);

export async function getSkills(a: Access): Promise<Record<number, number>> {
  const { skills } = await call<{ skills: { skill_id: number; active_skill_level: number }[] }>(a, `${of(a)}/skills`);
  return Object.fromEntries(skills.map((s) => [s.skill_id, s.active_skill_level]));
}

export interface Training {
  /** Livelli allenati, anche quelli che un clone Alpha non può usare. */
  known: Known;
  points: number;
  /** Punti ancora da assegnare. */
  free: number;
  /** Qualche livello allenato adesso non si può usare: succede solo ai cloni Alpha. */
  capped: boolean;
  attributes: Attributes;
}

export async function getTraining(a: Access): Promise<Training> {
  const [sheet, attributes] = await Promise.all([
    call<{ skills: { skill_id: number; active_skill_level: number; trained_skill_level: number; skillpoints_in_skill: number }[]; total_sp: number; unallocated_sp?: number }>(a, `${of(a)}/skills`),
    call<Attributes>(a, `${of(a)}/attributes`),
  ]);
  return {
    known: Object.fromEntries(sheet.skills.map((s) => [s.skill_id, { level: s.trained_skill_level, points: s.skillpoints_in_skill }])),
    points: sheet.total_sp, free: sheet.unallocated_sp ?? 0,
    capped: sheet.skills.some((s) => s.active_skill_level < s.trained_skill_level), attributes,
  };
}

export async function getSkillQueue(a: Access): Promise<Queued[]> {
  const rows = await call<{ skill_id: number; finished_level: number; queue_position: number; start_date?: string; finish_date?: string; training_start_sp?: number; level_start_sp?: number; level_end_sp?: number }[]>(a, `${of(a)}/skillqueue`);
  const time = (date?: string) => (date ? Date.parse(date) : undefined);
  return rows.sort((x, y) => x.queue_position - y.queue_position).map((r) => ({
    skill: r.skill_id, level: r.finished_level, start: time(r.start_date), finish: time(r.finish_date),
    from: r.training_start_sp, levelStart: r.level_start_sp, levelEnd: r.level_end_sp,
  }));
}

export const getFittings = (a: Access) => call<(EsiFitting & { fitting_id: number })[]>(a, `${of(a)}/fittings`);

export const saveFitting = (a: Access, fitting: EsiFitting) =>
  call<{ fitting_id: number }>(a, `${of(a)}/fittings`, post({ description: '', ...fitting }));

/** Contenuto della stiva della nave attuale (CCP lo aggiorna ogni ora). */
export async function getCargo(a: Access): Promise<{ typeId: number; quantity: number }[]> {
  const [{ ship_item_id }, rows] = await Promise.all([getShip(a), getAssets(a)]);
  return rows.filter((r) => r.location_id === ship_item_id && r.location_flag === 'Cargo').map((r) => ({ typeId: r.type_id, quantity: r.quantity }));
}

export interface Colony {
  planet_id: number;
  planet_type: string;
  solar_system_id: number;
  upgrade_level: number;
  num_pins: number;
  last_update: string;
}

export interface ColonyPin {
  pin_id: number;
  type_id: number;
  latitude: number;
  longitude: number;
  schematic_id?: number;
  install_time?: string;
  expiry_time?: string;
  contents?: { type_id: number; amount: number }[];
  extractor_details?: { heads: unknown[]; cycle_time?: number; product_type_id?: number; qty_per_cycle?: number };
  factory_details?: { schematic_id: number };
}

export interface ColonyLayout {
  pins: ColonyPin[];
  links: { source_pin_id: number; destination_pin_id: number; link_level: number }[];
  routes: { source_pin_id: number; destination_pin_id: number; content_type_id: number; quantity: number }[];
}

export const getColonies = (a: Access) => call<Colony[]>(a, `${of(a)}/planets`);
/** CCP ricalcola il contenuto dei magazzini solo quando si apre la colonia nel gioco. */
export const getColony = (a: Access, planet: number) => call<ColonyLayout>(a, `${of(a)}/planets/${planet}`);

export interface IndustryJob {
  job_id: number;
  activity_id: number;
  blueprint_type_id: number;
  product_type_id?: number;
  station_id: number;
  runs: number;
  cost?: number;
  status: 'active' | 'cancelled' | 'delivered' | 'paused' | 'ready' | 'reverted';
  start_date: string;
  end_date: string;
}

export const getIndustryJobs = (a: Access) => call<IndustryJob[]>(a, `${of(a)}/industry/jobs`);

export interface OwnedBlueprint {
  item_id: number;
  type_id: number;
  location_id: number;
  /** -1 originale, -2 copia, positivo per una pila di originali nuovi. */
  quantity: number;
  /** Lanci rimasti di una copia, -1 per un originale. */
  runs: number;
  material_efficiency: number;
  time_efficiency: number;
}

/** Elenchi divisi in pagine: il numero di pagine arriva con la prima. */
async function pages<T>(a: Access, path: string): Promise<T[]> {
  const page = async (n: number) => esi(`${path}?page=${n}`, { headers: { Authorization: `Bearer ${await a.token()}` } });
  const first = await page(1);
  const rows: T[] = await first.json();
  const count = Number(first.headers.get('X-Pages') ?? 1);
  for (let n = 2; n <= count; n++) rows.push(...await (await page(n)).json());
  return rows;
}

export const getAssets = (a: Access) => pages<AssetRow>(a, `${of(a)}/assets`);

/** CCP accetta al massimo 1000 oggetti per volta, tutti ancora esistenti. */
const NAMES_AT_ONCE = 1000;
/** Nomi dati dal giocatore a navi e contenitori. Chi non ne ha uno manca dall'elenco. */
export async function getAssetNames(a: Access, ids: number[]): Promise<Map<number, string>> {
  const names = new Map<number, string>();
  for (let i = 0; i < ids.length; i += NAMES_AT_ONCE) {
    const rows = await call<{ item_id: number; name: string }[]>(a, `${of(a)}/assets/names`, post(ids.slice(i, i + NAMES_AT_ONCE)));
    for (const { item_id, name } of rows) if (name && name !== 'None') names.set(item_id, name);
  }
  return names;
}

export const getBlueprints = (a: Access) => pages<OwnedBlueprint>(a, `${of(a)}/blueprints`);

export interface MiningEntry {
  /** AAAA-MM-GG. */
  date: string;
  solar_system_id: number;
  type_id: number;
  quantity: number;
}

export const getMining = (a: Access) => pages<MiningEntry>(a, `${of(a)}/mining`);

/** Movimenti degli ultimi 30 giorni. */
export const getJournal = async (a: Access): Promise<Entry[]> =>
  (await pages<{ id: number; date: string; amount?: number; ref_type: string }>(a, `${of(a)}/wallet/journal`))
    .map((r) => ({ id: r.id, date: Date.parse(r.date), amount: r.amount ?? 0, type: r.ref_type }));

export interface Trade {
  id: number;
  date: number;
  type: number;
  buy: boolean;
  quantity: number;
  price: number;
  place: number;
}

/** Gli acquisti e le vendite più recenti: ne basta una pagina. */
export const getTrades = async (a: Access): Promise<Trade[]> =>
  (await call<any[]>(a, `${of(a)}/wallet/transactions`)).map((r) => ({
    id: r.transaction_id, date: Date.parse(r.date), type: r.type_id, buy: r.is_buy, quantity: r.quantity, price: r.unit_price, place: r.location_id,
  })).sort((x, y) => y.date - x.date);

export const getOrders = async (a: Access): Promise<MyOrder[]> =>
  (await call<any[]>(a, `${of(a)}/orders`)).map((r) => ({
    id: r.order_id, type: r.type_id, buy: !!r.is_buy_order, price: r.price, left: r.volume_remain, total: r.volume_total,
    station: r.location_id, region: r.region_id, ends: Date.parse(r.issued) + r.duration * 86_400_000, escrow: r.escrow ?? 0,
  }));

export const getStructure = (a: Access, id: number) => call<{ name: string; solar_system_id: number }>(a, `/universe/structures/${id}`);

export const getOnline = async (a: Access) => (await call<{ online: boolean }>(a, `${of(a)}/online`)).online;

/** Apre nel client di gioco la scheda di mercato di un oggetto. */
export const openMarketDetails = (a: Access, type: number) => call(a, `/ui/openwindow/marketdetails?type_id=${type}`, { method: 'POST' });

/** Tempo lasciato al gioco per svuotare la vecchia rotta. */
const CLEAR_PAUSE = 500;

/**
 * Sostituisce la rotta nel client di gioco, un waypoint alla volta. Il gioco rifiuta una destinazione già
 * presente nella vecchia rotta, anche se gli si chiede di cancellarla: prima la si svuota puntando al
 * sistema in cui si trova il pilota, l'unico modo offerto dalle API (github.com/esi/esi-issues/issues/271).
 */
export async function sendRoute(a: Access, here: number, systemIds: number[]): Promise<void> {
  const waypoint = (id: number, clear: boolean) => {
    const query = new URLSearchParams({ destination_id: String(id), add_to_beginning: 'false', clear_other_waypoints: String(clear) });
    return call(a, `/ui/autopilot/waypoint?${query}`, { method: 'POST' });
  };
  await waypoint(here, true);
  await new Promise((done) => setTimeout(done, CLEAR_PAUSE));
  for (const id of systemIds) await waypoint(id, false);
}
