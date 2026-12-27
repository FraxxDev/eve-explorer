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

/** Materiali o prodotti: id e quantità. */
export type Amount = [type: number, quantity: number];

/** Una ricetta dei pianeti: secondi per ciclo, prodotto, ingredienti. */
export interface Schematic {
  id: number;
  time: number;
  output: Amount;
  inputs: Amount[];
}

/** Un progetto che si può lanciare: 1 = produzione, 11 = reazione. Quantità e tempo sono per un lancio, senza bonus. */
export interface Blueprint {
  id: number;
  activity: 1 | 11;
  time: number;
  output: Amount;
  materials: Amount[];
}

/** Ciò che si estrae dallo spazio. */
export interface Ore {
  id: number;
  kind: 'ore' | 'moon' | 'ice' | 'gas';
  /** Versione compressa. */
  compressed: number;
  /** Pezzi necessari per ogni raffinazione. */
  batch: number;
  /** Minerali di ogni raffinazione, con resa del 100%. Vuoto per il gas. */
  yields: Amount[];
}

/** Una skill da avere e a che livello. */
export type Need = [skill: number, level: number];

/** [moltiplicatore del tempo, attributo principale, attributo secondario, indice del gruppo] */
export type SkillRow = [rank: number, primary: number, secondary: number, group: number];

/** Dati della sezione Skill, caricati solo quando serve. */
export interface SkillData {
  build: number;
  groups: string[];
  skills: Record<number, SkillRow>;
  /** Requisiti diretti di skill, navi e di tutto ciò che si monta o si usa. */
  needs: Record<number, Need[]>;
}

/** Dati della sezione Produzione, caricati solo quando serve. */
export interface ProductionData {
  build: number;
  schematics: Schematic[];
  blueprints: Blueprint[];
  ores: Ore[];
}
