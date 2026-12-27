/** Formati compatti dei dati di gioco generati dall'archivio CCP. */

import type { GroupRow } from '../domain/catalogue.ts';

export type SlotKind = 'high' | 'medium' | 'low' | 'rig';

/** [id, nome, sicurezza, x, y, indice regione, indice costellazione, stazioni NPC] */
export type SystemRow = [number, string, number, number, number, number, number, number];

export interface RegionInfo {
  id: number;
  name: string;
  pirate: string;
}

export interface MapData {
  build: number;
  released: string;
  regions: RegionInfo[];
  constellations: string[];
  systems: SystemRow[];
  gates: [number, number][];
}

/** [id, nome, volume m³, categoria di mercato, livello tecnologico] per tutto ciò che si vende sul mercato. */
export type MarketRow = [number, string, number, number, number?];

export interface HullInfo {
  id: number;
  name: string;
  group: string;
  slots: Record<SlotKind, number>;
  cargo: number;
  tech: number;
  rigSize: number;
  cpu: number;
  power: number;
}

export interface ModuleInfo {
  id: number;
  name: string;
  group: string;
  slot: SlotKind;
  meta: number;
  cpu: number;
  power: number;
  rigSize?: number;
  charges?: number[];
  chargeSize?: number;
  capacity?: number;
}

export interface ChargeInfo {
  id: number;
  name: string;
  groupId: number;
  volume: number;
  size?: number;
}

export interface FitCatalog {
  build: number;
  hulls: HullInfo[];
  modules: ModuleInfo[];
  charges: ChargeInfo[];
  skills: Record<number, string>;
  /** Livelli massimi raggiungibili con account gratuito. */
  alpha: Record<number, number>;
}

export interface GameData {
  map: MapData;
  market: MarketRow[];
  /** Categorie del mercato. Manca nei dati salvati da versioni vecchie dell'app. */
  tree: GroupRow[];
  fit: FitCatalog;
}
